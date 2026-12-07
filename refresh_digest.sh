#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE="${WORKSPACE:-/gemini}"
TRIAGE_SCRIPT="${TRIAGE_SCRIPT:-$HOME/.gemini/config/skills/convo-triage/scripts/triage_convos.py}"
PROJECT_ONLY=0
CONVS_FILE=""

usage() {
  cat <<'EOF'
Usage: refresh_digest.sh [--workspace DIR] [--conversations-json FILE | --project-only] [--push]

Fetches non-archived conversations via curl -fsS when ANTIGRAVITY_LS_ADDRESS and
ANTIGRAVITY_CSRF_TOKEN are available, falling back to the local read-only
triage_convos.py JSON export when the LS endpoint is unavailable or unset.
Validates non-empty JSON before regenerating the digest site, and optionally
commits and pushes changes to origin/main.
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
    TMP_JSON="$(mktemp /tmp/agy_convs_latest.XXXXXX.json)"
    FETCHED=0
    if [[ -n "${ANTIGRAVITY_LS_ADDRESS:-}" && -n "${ANTIGRAVITY_CSRF_TOKEN:-}" ]]; then
      if curl -fsS -X POST "http://${ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/ListConversations" \
        -H "Content-Type: application/json" \
        -H "Connect-Protocol-Version: 1" \
        -H "x-antigravity-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}" \
        -d '{"pageSize": 100, "includeArchived": false}' \
        -o "$TMP_JSON" 2>/dev/null; then
        FETCHED=1
      else
        echo "Note: ListConversations HTTP request failed; falling back to local triage_convos.py." >&2
      fi
    fi

    if [[ "$FETCHED" -eq 0 ]]; then
      if [[ -f "$TRIAGE_SCRIPT" ]]; then
        python3 "$TRIAGE_SCRIPT" --hours 48 --limit 100 --json > "$TMP_JSON"
        FETCHED=1
      else
        echo "ERROR: Neither ListConversations env vars nor $TRIAGE_SCRIPT are available (or pass --conversations-json / --project-only)." >&2
        exit 1
      fi
    fi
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

# Always refresh the local-only (gitignored) interactive triage page with expandable full-tail drawers
if [[ -f "$TRIAGE_SCRIPT" ]]; then
  python3 "$TRIAGE_SCRIPT" --hours 168 --limit 40 --deep --html "$SCRIPT_DIR/local_triage.html" >/dev/null 2>&1 || true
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
