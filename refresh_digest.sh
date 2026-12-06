#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE="${WORKSPACE:-/gemini}"
PROJECT_ONLY=0
CONVS_FILE=""

usage() {
  cat <<'EOF'
Usage: refresh_digest.sh [--workspace DIR] [--conversations-json FILE | --project-only] [--push]

Fetches non-archived conversations via curl -fsS (unless --conversations-json or
--project-only is given), validates non-empty JSON, regenerates the digest site,
and optionally commits and pushes changes to origin/main.
EOF
}

PUSH=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --workspace)
      WORKSPACE="$2"
      shift 2
      ;;
    --conversations-json)
      CONVS_FILE="$2"
      shift 2
      ;;
    --project-only)
      PROJECT_ONLY=1
      shift
      ;;
    --push)
      PUSH=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

TMP_JSON=""
cleanup() {
  if [[ -n "$TMP_JSON" && -f "$TMP_JSON" ]]; then
    rm -f "$TMP_JSON"
  fi
}
trap cleanup EXIT

if [[ "$PROJECT_ONLY" -eq 1 ]]; then
  python3 "$SCRIPT_DIR/publish_digest.py" --workspace "$WORKSPACE"
else
  if [[ -z "$CONVS_FILE" ]]; then
    if [[ -z "${ANTIGRAVITY_LS_ADDRESS:-}" || -z "${ANTIGRAVITY_CSRF_TOKEN:-}" ]]; then
      echo "ERROR: ANTIGRAVITY_LS_ADDRESS and ANTIGRAVITY_CSRF_TOKEN must be set (or pass --conversations-json / --project-only)." >&2
      exit 1
    fi
    TMP_JSON="$(mktemp /tmp/agy_convs_latest.XXXXXX.json)"
    curl -fsS -X POST "http://${ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/ListConversations" \
      -H "Content-Type: application/json" \
      -H "Connect-Protocol-Version: 1" \
      -H "x-antigravity-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}" \
      -d '{"pageSize": 100, "includeArchived": false}' \
      -o "$TMP_JSON"
    CONVS_FILE="$TMP_JSON"
  fi

  if [[ ! -s "$CONVS_FILE" ]]; then
    echo "ERROR: conversations JSON file is missing or empty: $CONVS_FILE" >&2
    exit 1
  fi

  python3 "$SCRIPT_DIR/publish_digest.py" \
    --workspace "$WORKSPACE" \
    --conversations-json "$CONVS_FILE"
fi

if [[ "$PUSH" -eq 1 ]]; then
  if [[ -n "$(git -C "$SCRIPT_DIR" status --porcelain)" ]]; then
    git -C "$SCRIPT_DIR" add -A
    git -C "$SCRIPT_DIR" commit -m "Daily agent digest update $(date +%Y-%m-%d)"
    git -C "$SCRIPT_DIR" push origin main
  else
    echo "No changes to commit."
  fi
fi
