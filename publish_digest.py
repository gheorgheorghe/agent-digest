#!/usr/bin/env python3
"""Generate the public, allowlist-filtered Engineering Agent Digest site.

Reads:
  - public_allowlist.json (strict allowlist of public projects & keywords)
  - optional --conversations-json (raw JSON from ConversationService/ListConversations)
  - allowlisted project paths inside --workspace (default: /gemini)

Writes (inside the repo directory containing this script):
  - index.html            (Observatory-themed static dashboard)
  - digest.md             (clean Markdown mirror)
  - digest.json           (structured public JSON feed)
  - history/YYYY-MM-DD.md (rolling daily Markdown archive)
  - history/index.json    (archive manifest)

Privacy guarantees:
  - Conversations MUST match conversation_allowlist_keywords AND NOT match
    conversation_denylist_keywords.
  - Raw prompt summaries (`state.summary`) and conversation IDs are discarded.
  - Only workspace directories/files explicitly listed in `projects` are scanned.
  - Only repo-relative paths are emitted (no absolute local filesystem paths).
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
from pathlib import Path
from typing import Any


def parse_iso_utc(ts: str | None) -> dt.datetime | None:
    if not ts:
        return None
    s = ts.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    # Truncate nanoseconds to microseconds if present
    if "." in s:
        head, rest = s.split(".", 1)
        sign_idx = max(rest.find("+"), rest.find("-"))
        if sign_idx != -1:
            frac = rest[:sign_idx][:6]
            tz = rest[sign_idx:]
            s = f"{head}.{frac}{tz}"
        else:
            s = f"{head}.{rest[:6]}"
    try:
        parsed = dt.datetime.fromisoformat(s)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc)
    except ValueError:
        return None


def fmt_age(now_utc: dt.datetime, when_utc: dt.datetime | None) -> str:
    if when_utc is None:
        return "unknown"
    delta = (now_utc - when_utc).total_seconds()
    if delta < 0:
        return "just now"
    if delta < 90:
        return "just now"
    mins = int(delta // 60)
    if mins < 60:
        return f"{mins}m ago"
    hours = mins // 60
    rem_m = mins % 60
    if hours < 24:
        return f"{hours}h {rem_m}m ago" if rem_m else f"{hours}h ago"
    days = hours // 24
    return f"{days}d ago"


def fmt_local(when_utc: dt.datetime | None, tz: dt.timezone) -> str:
    if when_utc is None:
        return "—"
    return when_utc.astimezone(tz).strftime("%Y-%m-%d %H:%M")


def is_allowed_conversation(
    title: str, allow_kw: list[str], deny_kw: list[str]
) -> bool:
    t = title.strip().lower()
    if not t:
        return False
    for bad in deny_kw:
        if bad.lower() in t:
            return False
    for good in allow_kw:
        if good.lower() in t:
            return True
    return False


def filter_conversations(
    raw_convs: list[dict[str, Any]],
    allow_kw: list[str],
    deny_kw: list[str],
    now_utc: dt.datetime,
    lookback_hours: float,
    tz: dt.timezone,
) -> dict[str, list[dict[str, Any]]]:
    cutoff = now_utc - dt.timedelta(hours=lookback_hours)
    active: list[dict[str, Any]] = []
    quiet: list[dict[str, Any]] = []
    recent_idle: list[dict[str, Any]] = []

    for conv in raw_convs:
        ann = conv.get("annotations") or {}
        state = conv.get("state") or {}
        title = (ann.get("title") or "").strip()
        if not is_allowed_conversation(title, allow_kw, deny_kw):
            continue

        run_state = state.get("runState") or "RUN_STATE_IDLE"
        upd_utc = parse_iso_utc(state.get("updateTime"))
        age_sec = (
            max(0.0, (now_utc - upd_utc).total_seconds())
            if upd_utc is not None
            else float("inf")
        )

        entry = {
            "title": title,
            "run_state": run_state,
            "updated_utc": upd_utc.isoformat() if upd_utc else None,
            "updated_local": fmt_local(upd_utc, tz),
            "age": fmt_age(now_utc, upd_utc),
            "_sort_ts": upd_utc.timestamp() if upd_utc else 0.0,
        }

        if run_state == "RUN_STATE_RUNNING":
            if age_sec <= 15 * 60:
                entry["status_bucket"] = "active"
                active.append(entry)
            else:
                entry["status_bucket"] = "quiet"
                quiet.append(entry)
        elif upd_utc is not None and upd_utc >= cutoff:
            entry["status_bucket"] = "idle"
            recent_idle.append(entry)

    for bucket in (active, quiet, recent_idle):
        bucket.sort(key=lambda x: x["_sort_ts"], reverse=True)
        for item in bucket:
            item.pop("_sort_ts", None)

    return {
        "active": active,
        "quiet": quiet,
        "recent_idle": recent_idle,
    }


def scan_projects(
    workspace: Path,
    projects_cfg: list[dict[str, Any]],
    exclude_dirs: set[str],
    exclude_exts: set[str],
    now_utc: dt.datetime,
    lookback_hours: float,
    tz: dt.timezone,
) -> list[dict[str, Any]]:
    cutoff_ts = (now_utc - dt.timedelta(hours=lookback_hours)).timestamp()
    now_ts = now_utc.timestamp()
    results: list[dict[str, Any]] = []

    for proj in projects_cfg:
        rel_root = proj["path"]
        target = workspace / rel_root
        recent_files: list[dict[str, Any]] = []

        if target.is_file():
            try:
                st = target.stat()
                mtime = min(st.st_mtime, now_ts)
                if mtime >= cutoff_ts:
                    mt_utc = dt.datetime.fromtimestamp(mtime, tz=dt.timezone.utc)
                    recent_files.append(
                        {
                            "path": rel_root,
                            "updated_local": fmt_local(mt_utc, tz),
                            "age": fmt_age(now_utc, mt_utc),
                            "_mtime": mtime,
                        }
                    )
            except OSError:
                pass
        elif target.is_dir():
            for root, dirs, files in os.walk(target):
                dirs[:] = [
                    d
                    for d in dirs
                    if d not in exclude_dirs and not d.startswith(".")
                ]
                root_p = Path(root)
                for fn in files:
                    if fn.startswith("."):
                        continue
                    fp = root_p / fn
                    if fp.suffix.lower() in exclude_exts:
                        continue
                    try:
                        st = fp.stat()
                    except OSError:
                        continue
                    mtime = min(st.st_mtime, now_ts)
                    if mtime >= cutoff_ts:
                        mt_utc = dt.datetime.fromtimestamp(
                            mtime, tz=dt.timezone.utc
                        )
                        rel_file = fp.relative_to(workspace).as_posix()
                        recent_files.append(
                            {
                                "path": rel_file,
                                "updated_local": fmt_local(mt_utc, tz),
                                "age": fmt_age(now_utc, mt_utc),
                                "_mtime": mtime,
                            }
                        )

        recent_files.sort(key=lambda x: x["_mtime"], reverse=True)
        total_touched = len(recent_files)
        latest_mtime = recent_files[0]["_mtime"] if recent_files else 0.0
        latest_age = recent_files[0]["age"] if recent_files else "no changes in 24h"
        latest_local = recent_files[0]["updated_local"] if recent_files else "—"

        trimmed_files = []
        for f in recent_files[:20]:
            trimmed_files.append(
                {
                    "path": f["path"],
                    "updated_local": f["updated_local"],
                    "age": f["age"],
                }
            )

        results.append(
            {
                "path": rel_root,
                "name": proj["name"],
                "category": proj.get("category", "Engineering"),
                "repo_url": proj.get("repo_url", ""),
                "description": proj.get("description", ""),
                "files_touched_24h": total_touched,
                "latest_age": latest_age,
                "latest_local": latest_local,
                "recent_files": trimmed_files,
                "_latest_mtime": latest_mtime,
            }
        )

    results.sort(key=lambda x: (x["files_touched_24h"] > 0, x["_latest_mtime"]), reverse=True)
    for item in results:
        item.pop("_latest_mtime", None)
    return results


def render_markdown(payload: dict[str, Any]) -> str:
    meta = payload["meta"]
    convs = payload["conversations"]
    projects = payload["projects"]
    stats = payload["stats"]

    lines = [
        f"# {meta['site_title']}",
        "",
        f"- **Updated:** {meta['generated_local']} ({meta['timezone_label']})",
        f"- **Window:** Last {meta['lookback_hours']} hours",
        f"- **Active Streams:** {stats['active_streams']} active, {stats['quiet_streams']} quiet, {stats['idle_recent']} recently finished",
        f"- **Workspace Output:** {stats['projects_touched']} projects touched ({stats['total_files_touched']} files updated)",
        "",
        "> Public allowlisted view — personal conversations and private paths are excluded.",
        "",
        "## Agent Streams",
        "",
    ]

    if convs["active"]:
        lines.append("### Actively Running")
        for c in convs["active"]:
            lines.append(f"- **{c['title']}** — `ACTIVE` *(updated {c['age']}, {c['updated_local']})*")
        lines.append("")

    if convs["quiet"]:
        lines.append("### Running (Quiet / Waiting)")
        for c in convs["quiet"]:
            lines.append(f"- **{c['title']}** — `QUIET` *(last update {c['age']}, {c['updated_local']})*")
        lines.append("")

    if convs["recent_idle"]:
        lines.append("### Recently Finished / Idle (24h)")
        for c in convs["recent_idle"]:
            lines.append(f"- **{c['title']}** — `IDLE` *(updated {c['age']}, {c['updated_local']})*")
        lines.append("")

    if not (convs["active"] or convs["quiet"] or convs["recent_idle"]):
        lines.append("_No allowlisted agent conversations reported in this snapshot._")
        lines.append("")

    lines.append("## Allowlisted Project Activity (24h)")
    lines.append("")
    for p in projects:
        f_word = "file" if p["files_touched_24h"] == 1 else "files"
        status_note = (
            f"{p['files_touched_24h']} {f_word} updated · latest {p['latest_age']}"
            if p["files_touched_24h"] > 0
            else "No changes in last 24h"
        )
        title_md = f"[{p['name']}]({p['repo_url']})" if p["repo_url"] else p["name"]
        lines.append(f"### {title_md} — *{p['category']}*")
        lines.append(f"{p['description']}  ")
        lines.append(f"**Status:** {status_note}")
        if p["recent_files"]:
            lines.append("")
            for f in p["recent_files"][:10]:
                lines.append(f"- `{f['path']}` *({f['age']})*")
            if p["files_touched_24h"] > 10:
                lines.append(f"- _…and {p['files_touched_24h'] - 10} more files_")
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def render_html(payload: dict[str, Any], history_dates: list[str]) -> str:
    esc = html.escape
    meta = payload["meta"]
    convs = payload["conversations"]
    projects = payload["projects"]
    stats = payload["stats"]

    def stream_rows(items: list[dict[str, Any]], badge_cls: str, badge_label: str) -> str:
        if not items:
            return ""
        out = []
        for c in items:
            out.append(
                f"""
                <div class="stream-row">
                  <div class="stream-main">
                    <span class="badge {badge_cls}">{esc(badge_label)}</span>
                    <span class="stream-title">{esc(c['title'])}</span>
                  </div>
                  <div class="stream-meta mono">{esc(c['age'])} · {esc(c['updated_local'])}</div>
                </div>"""
            )
        return "\n".join(out)

    all_streams_html = (
        stream_rows(convs["active"], "badge-ok", "ACTIVE")
        + stream_rows(convs["quiet"], "badge-warn", "QUIET")
        + stream_rows(convs["recent_idle"], "badge-muted", "IDLE")
    )
    if not all_streams_html.strip():
        all_streams_html = '<p class="empty-note">No allowlisted agent conversations reported in this snapshot.</p>'

    project_cards: list[str] = []
    for p in projects:
        touched = p["files_touched_24h"]
        is_hot = touched > 0
        card_cls = "project-card is-hot" if is_hot else "project-card is-cool"
        badge_html = (
            f'<span class="badge badge-ok">{touched} file{"s" if touched != 1 else ""} · {esc(p["latest_age"])}</span>'
            if is_hot
            else '<span class="badge badge-muted">Quiet (24h)</span>'
        )
        name_html = (
            f'<a href="{esc(p["repo_url"])}" target="_blank" rel="noopener noreferrer">{esc(p["name"])} ↗</a>'
            if p["repo_url"]
            else esc(p["name"])
        )

        files_html = ""
        if p["recent_files"]:
            li_items = "\n".join(
                f'<li><span class="mono file-path">{esc(f["path"])}</span><span class="mono file-age">{esc(f["age"])}</span></li>'
                for f in p["recent_files"]
            )
            more_note = (
                f'<div class="more-note">+ {touched - len(p["recent_files"])} additional files modified</div>'
                if touched > len(p["recent_files"])
                else ""
            )
            open_attr = " open" if touched <= 8 else ""
            files_html = f"""
              <details class="file-drawer"{open_attr}>
                <summary>Recently modified files ({touched})</summary>
                <ul class="file-list">{li_items}</ul>
                {more_note}
              </details>"""

        project_cards.append(
            f"""
            <article class="{card_cls}">
              <div class="card-top">
                <div class="card-heading">
                  <h3 class="card-title">{name_html}</h3>
                  <span class="cat-pill">{esc(p['category'])}</span>
                </div>
                {badge_html}
              </div>
              <p class="card-desc">{esc(p['description'])}</p>
              {files_html}
            </article>"""
        )

    history_links = "\n".join(
        f'<a class="hist-chip mono" href="history/{esc(d)}.md">{esc(d)}</a>'
        for d in history_dates[:14]
    )

    return f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(meta['site_title'])}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400&display=swap" rel="stylesheet">
  <style>
    /* Observatory Palette (matching report-theme standard) */
    :root, [data-theme="light"] {{
      --bg: #FAF9F6;
      --surface: #FFFFFF;
      --surface-alt: #F2F0EA;
      --border: #E2DFD7;
      --border-strong: #C9C4B8;
      --ink: #161B22;
      --ink-secondary: #364152;
      --ink-muted: #5C6778;
      --accent: #1E4D8C;
      --accent-soft: rgba(30, 77, 140, 0.09);
      --accent-2: #C84B28;
      --ok: #157F5B;
      --ok-soft: rgba(21, 127, 91, 0.11);
      --warn: #B45309;
      --warn-soft: rgba(180, 83, 9, 0.11);
      --shadow-sm: 0 1px 2px rgba(22, 27, 34, 0.04);
      --shadow-md: 0 6px 24px rgba(22, 27, 34, 0.06);
    }}
    [data-theme="dark"] {{
      --bg: #0F131A;
      --surface: #161C26;
      --surface-alt: #1D2532;
      --border: #283244;
      --border-strong: #3B4962;
      --ink: #E8ECF2;
      --ink-secondary: #C4CEDC;
      --ink-muted: #8E9CB2;
      --accent: #68A4F4;
      --accent-soft: rgba(104, 164, 244, 0.13);
      --accent-2: #F08056;
      --ok: #34D399;
      --ok-soft: rgba(52, 211, 153, 0.13);
      --warn: #FBBF24;
      --warn-soft: rgba(251, 191, 36, 0.13);
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.25);
      --shadow-md: 0 10px 28px rgba(0, 0, 0, 0.35);
    }}

    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }}
    .mono {{ font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace; }}
    a {{ color: var(--accent); text-decoration: none; }}
    a:hover {{ text-decoration: underline; }}

    .wrap {{
      max-width: 1040px;
      margin: 0 auto;
      padding: 2.5rem 1.25rem 4rem;
    }}

    header {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 1.5rem;
      margin-bottom: 1.75rem;
    }}
    .kicker {{
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent-2);
      margin-bottom: 0.35rem;
    }}
    h1 {{
      font-family: 'Newsreader', Georgia, serif;
      font-size: clamp(1.9rem, 3.2vw, 2.5rem);
      font-weight: 600;
      letter-spacing: -0.02em;
      margin: 0 0 0.45rem;
      line-height: 1.15;
    }}
    .subtitle {{
      margin: 0;
      color: var(--ink-secondary);
      max-width: 66ch;
      font-size: 0.96rem;
    }}
    .header-actions {{
      display: flex;
      gap: 0.5rem;
      align-items: center;
      flex-shrink: 0;
    }}
    .btn {{
      appearance: none;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--ink);
      border-radius: 8px;
      padding: 0.45rem 0.75rem;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      box-shadow: var(--shadow-sm);
    }}
    .btn:hover {{ background: var(--surface-alt); text-decoration: none; }}

    .kpi-grid {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 0.9rem;
      margin-bottom: 2rem;
    }}
    .kpi {{
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1rem 1.15rem;
      box-shadow: var(--shadow-sm);
    }}
    .kpi-label {{
      font-size: 0.76rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ink-muted);
      margin-bottom: 0.3rem;
    }}
    .kpi-val {{
      font-family: 'Newsreader', Georgia, serif;
      font-size: 1.85rem;
      font-weight: 600;
      line-height: 1.1;
    }}
    .kpi-sub {{
      font-size: 0.8rem;
      color: var(--ink-muted);
      margin-top: 0.25rem;
    }}

    section {{ margin-bottom: 2.25rem; }}
    .sec-head {{
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      margin-bottom: 0.85rem;
    }}
    h2 {{
      font-family: 'Newsreader', Georgia, serif;
      font-size: 1.45rem;
      font-weight: 600;
      margin: 0;
    }}
    .sec-note {{
      font-size: 0.82rem;
      color: var(--ink-muted);
    }}

    .streams-box {{
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }}
    .stream-row {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 0.85rem 1.1rem;
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }}
    .stream-row:last-child {{ border-bottom: none; }}
    .stream-main {{
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-width: 0;
    }}
    .stream-title {{
      font-weight: 500;
      font-size: 0.95rem;
    }}
    .stream-meta {{
      font-size: 0.78rem;
      color: var(--ink-muted);
      white-space: nowrap;
    }}

    .badge {{
      display: inline-flex;
      align-items: center;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.71rem;
      font-weight: 600;
      padding: 0.18rem 0.5rem;
      border-radius: 999px;
      letter-spacing: 0.03em;
      white-space: nowrap;
    }}
    .badge-ok {{ background: var(--ok-soft); color: var(--ok); }}
    .badge-warn {{ background: var(--warn-soft); color: var(--warn); }}
    .badge-muted {{ background: var(--surface-alt); color: var(--ink-muted); }}

    .project-grid {{
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }}
    .project-card {{
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.3rem 1.5rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }}
    .project-card.is-hot {{
      border-left: 4px solid var(--accent);
    }}
    .project-card.is-cool {{
      opacity: 0.78;
      border-left: 4px solid var(--border-strong);
    }}
    .card-top {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }}
    .card-heading {{
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
      min-width: 0;
    }}
    .cat-pill {{
      font-size: 0.72rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--accent);
      background: var(--accent-soft);
      padding: 0.16rem 0.55rem;
      border-radius: 6px;
      white-space: nowrap;
    }}
    .card-title {{
      margin: 0;
      font-size: 1.12rem;
      font-weight: 600;
      line-height: 1.3;
    }}
    .card-desc {{
      margin: 0;
      font-size: 0.9rem;
      color: var(--ink-secondary);
      max-width: 82ch;
    }}

    .file-drawer {{
      margin-top: 0.35rem;
      border-top: 1px dashed var(--border);
      padding-top: 0.65rem;
      font-size: 0.84rem;
    }}
    .file-drawer summary {{
      cursor: pointer;
      font-weight: 600;
      color: var(--ink-secondary);
      user-select: none;
    }}
    .file-list {{
      list-style: none;
      margin: 0.6rem 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }}
    .file-list li {{
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      font-size: 0.8rem;
      padding: 0.26rem 0.5rem;
      border-radius: 6px;
    }}
    .file-list li:nth-child(odd) {{
      background: var(--surface-alt);
    }}
    .file-path {{
      color: var(--ink);
      overflow-wrap: anywhere;
    }}
    .file-age {{
      color: var(--ink-muted);
      flex-shrink: 0;
      font-size: 0.74rem;
      white-space: nowrap;
    }}
    .more-note {{
      margin-top: 0.4rem;
      font-size: 0.75rem;
      color: var(--ink-muted);
      font-style: italic;
    }}

    .hist-bar {{
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
    }}
    .hist-chip {{
      font-size: 0.78rem;
      padding: 0.3rem 0.6rem;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink-secondary);
    }}
    .hist-chip:hover {{
      border-color: var(--accent);
      color: var(--accent);
      text-decoration: none;
    }}

    footer {{
      border-top: 1px solid var(--border);
      padding-top: 1.25rem;
      margin-top: 2rem;
      font-size: 0.8rem;
      color: var(--ink-muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
    }}
    .empty-note {{
      padding: 1rem 1.1rem;
      margin: 0;
      color: var(--ink-muted);
      font-size: 0.9rem;
    }}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="kicker">Automated Daily Digest · Public Allowlist</div>
        <h1>{esc(meta['site_title'])}</h1>
        <p class="subtitle">{esc(meta['site_subtitle'])}</p>
      </div>
      <div class="header-actions">
        <a class="btn" href="digest.md">Markdown</a>
        <a class="btn" href="digest.json">JSON</a>
        <button class="btn" id="themeBtn" type="button" aria-label="Toggle color theme">Dark</button>
      </div>
    </header>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Active Agent Streams</div>
        <div class="kpi-val">{stats['active_streams']}</div>
        <div class="kpi-sub">{stats['quiet_streams']} quiet · {stats['idle_recent']} finished (24h)</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Projects Touched (24h)</div>
        <div class="kpi-val">{stats['projects_touched']} / {stats['projects_total']}</div>
        <div class="kpi-sub">Allowlisted engineering &amp; research repos</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Files Updated (24h)</div>
        <div class="kpi-val">{stats['total_files_touched']}</div>
        <div class="kpi-sub">Across allowlisted workspaces</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Last Refreshed</div>
        <div class="kpi-val" style="font-size:1.3rem;padding-top:0.2rem;">{esc(meta['generated_short'])}</div>
        <div class="kpi-sub mono">{esc(meta['timezone_label'])} · Daily 9:00 AM</div>
      </div>
    </div>

    <section>
      <div class="sec-head">
        <h2>Agent Streams</h2>
        <span class="sec-note">Allowlisted topics only · prompts &amp; private threads excluded</span>
      </div>
      <div class="streams-box">
        {all_streams_html}
      </div>
    </section>

    <section>
      <div class="sec-head">
        <h2>Project Activity (Last {meta['lookback_hours']}h)</h2>
        <span class="sec-note">Sorted by most recent workspace activity</span>
      </div>
      <div class="project-grid">
        {"".join(project_cards)}
      </div>
    </section>

    <section>
      <div class="sec-head">
        <h2>Daily Archive</h2>
        <span class="sec-note">Markdown snapshots</span>
      </div>
      <div class="hist-bar">
        {history_links}
      </div>
    </section>

    <footer>
      <span>Generated {esc(meta['generated_local'])} {esc(meta['timezone_label'])}</span>
      <span>Privacy-filtered via <code>public_allowlist.json</code></span>
    </footer>
  </div>

  <script>
    (function() {{
      const root = document.documentElement;
      const btn = document.getElementById('themeBtn');
      const saved = localStorage.getItem('digest-theme');
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial = saved || (prefersDark ? 'dark' : 'light');
      function apply(t) {{
        root.setAttribute('data-theme', t);
        btn.textContent = t === 'dark' ? 'Light' : 'Dark';
      }}
      apply(initial);
      btn.addEventListener('click', function() {{
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        localStorage.setItem('digest-theme', next);
        apply(next);
      }});
    }})();
  </script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build public allowlisted agent digest site.")
    parser.add_argument("--workspace", default="/gemini", help="Workspace root to scan")
    parser.add_argument("--conversations-json", default="", help="Optional path to ListConversations JSON output")
    parser.add_argument("--out-dir", default=str(Path(__file__).resolve().parent), help="Output directory")
    args = parser.parse_args()

    out_dir = Path(args.out_dir).resolve()
    cfg_path = out_dir / "public_allowlist.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))

    tz_offset = int(cfg.get("timezone_offset_hours", -8))
    tz = dt.timezone(dt.timedelta(hours=tz_offset))
    now_utc = dt.datetime.now(dt.timezone.utc)
    now_local = now_utc.astimezone(tz)
    lookback_hours = float(cfg.get("lookback_hours", 24))

    raw_convs: list[dict[str, Any]] = []
    if args.conversations_json:
        raw_text = Path(args.conversations_json).read_text(encoding="utf-8")
        idx = raw_text.find("{")
        if idx != -1:
            parsed = json.loads(raw_text[idx:])
            raw_convs = parsed.get("conversations", [])

    convs = filter_conversations(
        raw_convs=raw_convs,
        allow_kw=cfg.get("conversation_allowlist_keywords", []),
        deny_kw=cfg.get("conversation_denylist_keywords", []),
        now_utc=now_utc,
        lookback_hours=lookback_hours,
        tz=tz,
    )

    projects = scan_projects(
        workspace=Path(args.workspace),
        projects_cfg=cfg.get("projects", []),
        exclude_dirs=set(cfg.get("exclude_dir_names", [])),
        exclude_exts=set(cfg.get("exclude_extensions", [])),
        now_utc=now_utc,
        lookback_hours=lookback_hours,
        tz=tz,
    )

    stats = {
        "active_streams": len(convs["active"]),
        "quiet_streams": len(convs["quiet"]),
        "idle_recent": len(convs["recent_idle"]),
        "projects_total": len(projects),
        "projects_touched": sum(1 for p in projects if p["files_touched_24h"] > 0),
        "total_files_touched": sum(p["files_touched_24h"] for p in projects),
    }

    payload = {
        "meta": {
            "site_title": cfg.get("site_title", "Engineering Agent Digest"),
            "site_subtitle": cfg.get("site_subtitle", ""),
            "timezone_label": cfg.get("timezone_label", "PST (UTC-8)"),
            "lookback_hours": int(lookback_hours),
            "generated_utc": now_utc.isoformat(),
            "generated_local": now_local.strftime("%Y-%m-%d %H:%M"),
            "generated_short": now_local.strftime("%b %d, %I:%M %p"),
            "date_slug": now_local.strftime("%Y-%m-%d"),
        },
        "stats": stats,
        "conversations": convs,
        "projects": projects,
    }

    md_text = render_markdown(payload)

    history_dir = out_dir / "history"
    history_dir.mkdir(parents=True, exist_ok=True)
    today_slug = payload["meta"]["date_slug"]
    (history_dir / f"{today_slug}.md").write_text(md_text, encoding="utf-8")

    # Maintain rolling 60-day archive index
    history_files = sorted(
        (p.stem for p in history_dir.glob("*.md")), reverse=True
    )
    for stale in history_files[60:]:
        try:
            (history_dir / f"{stale}.md").unlink()
        except OSError:
            pass
    history_dates = history_files[:60]
    (history_dir / "index.json").write_text(
        json.dumps({"dates": history_dates}, indent=2) + "\n", encoding="utf-8"
    )

    (out_dir / "digest.md").write_text(md_text, encoding="utf-8")
    (out_dir / "digest.json").write_text(
        json.dumps(payload, indent=2) + "\n", encoding="utf-8"
    )
    (out_dir / "index.html").write_text(
        render_html(payload, history_dates), encoding="utf-8"
    )

    print(
        f"Generated digest: {stats['active_streams']} active, "
        f"{stats['quiet_streams']} quiet, {stats['idle_recent']} idle | "
        f"{stats['projects_touched']}/{stats['projects_total']} projects "
        f"({stats['total_files_touched']} files)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
