#!/usr/bin/env python3
"""Generate the public, allowlist-filtered Engineering Agent Digest site.

Reads:
  - public_allowlist.json (strict allowlist of public projects, keywords, next steps)
  - optional --conversations-json (raw JSON from ConversationService/ListConversations)
  - allowlisted project paths inside --workspace (default: /gemini)

Writes (inside the repo directory containing this script):
  - index.html            (Observatory-themed full-width row dashboard + lightbox)
  - digest.md             (clean Markdown mirror with next steps & thumbnails)
  - digest.json           (structured public JSON feed)
  - media/<proj>/*.webp   (compact WebP thumbnails resized for fast web loading)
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
import re
import shutil
from pathlib import Path
from typing import Any

try:
    from PIL import Image
except ImportError:
    Image = None  # type: ignore[assignment]


IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
ACRONYMS = {
    "fpga": "FPGA",
    "zu1cg": "ZU1CG",
    "zub1cg": "ZUB1CG",
    "r5f": "R5F",
    "gn": "GN",
    "imu": "IMU",
    "hil": "HIL",
    "rdm": "RDM",
    "tbd": "TBD",
    "cfar": "CFAR",
    "snr": "SNR",
    "rmse": "RMSE",
    "nees": "NEES",
    "3d": "3D",
    "vpm": "VPM",
    "tcn": "TCN",
    "ddr": "DDR",
    "rgmii": "RGMII",
    "pi": "PI",
    "pid": "PID",
    "ml": "ML",
    "dsp": "DSP",
}


def parse_iso_utc(ts: str | None) -> dt.datetime | None:
    if not ts:
        return None
    s = ts.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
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


def pretty_caption(filename: str) -> str:
    stem = Path(filename).stem
    stem = re.sub(r"^(fig\d+_|0?\d+_)", "", stem)
    words = re.split(r"[_\-]+", stem)
    out = []
    for w in words:
        if not w:
            continue
        lw = w.lower()
        out.append(ACRONYMS.get(lw, w.capitalize()))
    return " ".join(out) or stem


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "proj"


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


def match_stream_next_step(
    title: str, run_state: str, stream_rules: list[dict[str, str]]
) -> str:
    t = title.lower()
    for rule in stream_rules:
        if rule.get("match", "").lower() in t:
            return rule["next_step"]
    if run_state == "RUN_STATE_RUNNING":
        return "Monitor active run and review generated outputs once complete."
    return "Review recent outputs and decide whether to archive or queue a follow-up."


def filter_conversations(
    raw_convs: list[dict[str, Any]],
    allow_kw: list[str],
    deny_kw: list[str],
    stream_rules: list[dict[str, str]],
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
        title = (ann.get("title") or conv.get("title") or "").strip()
        if not is_allowed_conversation(title, allow_kw, deny_kw):
            continue

        run_state = state.get("runState")
        if not run_state:
            raw_status = str(conv.get("status") or "").upper()
            raw_bucket = str(conv.get("bucket") or "").upper()
            if "RUNNING" in raw_status or raw_bucket == "RUNNING":
                run_state = "RUN_STATE_RUNNING"
            else:
                run_state = "RUN_STATE_IDLE"

        upd_utc = parse_iso_utc(state.get("updateTime") or conv.get("updated_utc"))
        if upd_utc is None and conv.get("last_modified_local"):
            try:
                local_dt = dt.datetime.strptime(
                    str(conv["last_modified_local"]).strip(), "%Y-%m-%d %H:%M"
                )
                upd_utc = local_dt.replace(tzinfo=tz).astimezone(dt.timezone.utc)
            except ValueError:
                upd_utc = None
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
            "next_step": match_stream_next_step(title, run_state, stream_rules),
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


def build_project_thumbnails(
    workspace: Path,
    out_dir: Path,
    proj: dict[str, Any],
    exclude_dirs: set[str],
    max_thumbs: int,
    max_width: int,
    webp_quality: int,
    kept_media: set[Path],
) -> list[dict[str, Any]]:
    if Image is None or max_thumbs <= 0 or proj.get("disable_thumbnails"):
        return []

    rel_root = proj["path"]
    target = workspace / rel_root
    if not target.is_dir():
        return []

    candidates: list[Path] = []
    seen: set[Path] = set()

    # 1. Preferred hero images first
    for pref in proj.get("preferred_thumbs", []):
        p = (workspace / pref).resolve()
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS and p not in seen:
            candidates.append(p)
            seen.add(p)

    # 2. Fall back to newest non-thumb images inside the project
    if len(candidates) < max_thumbs:
        discovered: list[tuple[float, Path]] = []
        for root, dirs, files in os.walk(target):
            dirs[:] = [
                d
                for d in dirs
                if d not in exclude_dirs
                and not d.startswith(".")
                and d.lower() != "thumbs"
            ]
            root_p = Path(root)
            for fn in files:
                if fn.startswith("."):
                    continue
                fp = (root_p / fn).resolve()
                if fp in seen or fp.suffix.lower() not in IMAGE_EXTS:
                    continue
                try:
                    st = fp.stat()
                except OSError:
                    continue
                # Skip tiny icons (< 12 KB) and huge raw images (> 25 MB)
                if st.st_size < 12_000 or st.st_size > 25_000_000:
                    continue
                discovered.append((st.st_mtime, fp))
        discovered.sort(key=lambda x: x[0], reverse=True)
        for _, fp in discovered:
            if len(candidates) >= max_thumbs:
                break
            candidates.append(fp)
            seen.add(fp)

    selected = candidates[:max_thumbs]
    if not selected:
        return []

    proj_slug = slugify(rel_root)
    media_sub = out_dir / "media" / proj_slug
    media_sub.mkdir(parents=True, exist_ok=True)

    thumbs: list[dict[str, Any]] = []
    for src in selected:
        stem_slug = slugify(src.stem)
        dest_name = f"{stem_slug}.webp"
        dest = (media_sub / dest_name).resolve()
        full_name = f"{stem_slug}-full.webp"
        full_dest = (media_sub / full_name).resolve()
        try:
            with Image.open(src) as im:
                if im.mode in ("RGBA", "LA", "P"):
                    # Flatten transparency onto clean white for plots
                    bg = Image.new("RGB", im.size, (255, 255, 255))
                    im_rgba = im.convert("RGBA")
                    bg.paste(im_rgba, mask=im_rgba.split()[-1])
                    im_full = bg
                else:
                    im_full = im.convert("RGB")

                full_w, full_h = im_full.size
                # Save native full-resolution lossless WebP for crisp tiny plot text;
                # fall back to near-lossless Q=96 only for photo-heavy figures > 1.5 MB.
                im_full.save(full_dest, format="WEBP", lossless=True, quality=85, method=6)
                if full_dest.stat().st_size > 1_500_000:
                    im_full.save(full_dest, format="WEBP", quality=96, method=6)

                im_thumb = im_full
                w, h = full_w, full_h
                if w > max_width:
                    new_h = max(1, int(round(h * (max_width / w))))
                    im_thumb = im_full.resize((max_width, new_h), Image.Resampling.LANCZOS)
                    w, h = im_thumb.size

                im_thumb.save(dest, format="WEBP", quality=webp_quality, method=6)
        except Exception:
            continue

        kept_media.add(dest)
        kept_media.add(full_dest)
        size_kb = max(1, round(dest.stat().st_size / 1024))
        full_size_kb = max(1, round(full_dest.stat().st_size / 1024))
        thumbs.append(
            {
                "src": f"media/{proj_slug}/{dest_name}",
                "full_src": f"media/{proj_slug}/{full_name}",
                "caption": pretty_caption(src.name),
                "source_rel": src.relative_to(workspace.resolve()).as_posix(),
                "width": w,
                "height": h,
                "full_width": full_w,
                "full_height": full_h,
                "size_kb": size_kb,
                "full_size_kb": full_size_kb,
            }
        )

    return thumbs


def sync_project_studies(
    workspace: Path,
    out_dir: Path,
    proj: dict[str, Any],
    kept_reports: set[Path],
) -> list[dict[str, str]]:
    """Sync explicitly allowlisted self-contained HTML reports/static bundles into reports/."""
    bundle = proj.get("sync_bundle")
    if isinstance(bundle, dict):
        src_dir = (workspace / bundle["src_dir"]).resolve()
        dest_dir = (out_dir / bundle["dest_dir"]).resolve()
        if src_dir.is_dir():
            for item in bundle.get("include", []):
                sp = (src_dir / item).resolve()
                dp = (dest_dir / item).resolve()
                if sp.is_file():
                    dp.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(sp, dp)
                    kept_reports.add(dp)
                elif sp.is_dir():
                    for f in sp.rglob("*"):
                        if f.is_file() and not f.name.startswith("."):
                            rel = f.relative_to(sp)
                            df = (dp / rel).resolve()
                            df.parent.mkdir(parents=True, exist_ok=True)
                            shutil.copy2(f, df)
                            kept_reports.add(df)

    studies_out: list[dict[str, str]] = []
    for st in proj.get("studies", []):
        label = (st.get("label") or "").strip()
        url = (st.get("url") or "").strip()
        sync_src = (st.get("sync_src") or "").strip()
        if not label or not url:
            continue
        if sync_src:
            src_p = (workspace / sync_src).resolve()
            dest_p = (out_dir / url).resolve()
            if not src_p.is_file():
                continue
            dest_p.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_p, dest_p)
            kept_reports.add(dest_p)
        elif not url.startswith(("http://", "https://")):
            dest_p = (out_dir / url).resolve()
            if not dest_p.is_file():
                continue
            kept_reports.add(dest_p)
        studies_out.append({"label": label, "url": url})
    return studies_out


def prune_stale_reports(out_dir: Path, kept_reports: set[Path]) -> None:
    reports_root = out_dir / "reports"
    if not reports_root.exists():
        return
    for fp in reports_root.rglob("*"):
        if fp.is_file() and fp.resolve() not in kept_reports:
            try:
                fp.unlink()
            except OSError:
                pass
    for dp in sorted(reports_root.rglob("*"), reverse=True):
        if dp.is_dir():
            try:
                dp.rmdir()
            except OSError:
                pass


def prune_stale_media(out_dir: Path, kept_media: set[Path]) -> None:
    media_root = out_dir / "media"
    if not media_root.exists():
        return
    for fp in media_root.rglob("*"):
        if fp.is_file() and fp.resolve() not in kept_media:
            try:
                fp.unlink()
            except OSError:
                pass
    for dp in sorted(media_root.rglob("*"), reverse=True):
        if dp.is_dir():
            try:
                dp.rmdir()
            except OSError:
                pass


def scan_projects(
    workspace: Path,
    out_dir: Path,
    projects_cfg: list[dict[str, Any]],
    exclude_dirs: set[str],
    exclude_exts: set[str],
    max_thumbs: int,
    max_width: int,
    webp_quality: int,
    now_utc: dt.datetime,
    lookback_hours: float,
    tz: dt.timezone,
) -> list[dict[str, Any]]:
    cutoff_ts = (now_utc - dt.timedelta(hours=lookback_hours)).timestamp()
    now_ts = now_utc.timestamp()
    results: list[dict[str, Any]] = []
    kept_media: set[Path] = set()
    kept_reports: set[Path] = set()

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

        trimmed_files = [
            {
                "path": f["path"],
                "updated_local": f["updated_local"],
                "age": f["age"],
            }
            for f in recent_files[:20]
        ]

        studies = sync_project_studies(
            workspace=workspace,
            out_dir=out_dir,
            proj=proj,
            kept_reports=kept_reports,
        )

        thumbs = build_project_thumbnails(
            workspace=workspace,
            out_dir=out_dir,
            proj=proj,
            exclude_dirs=exclude_dirs,
            max_thumbs=max_thumbs,
            max_width=max_width,
            webp_quality=webp_quality,
            kept_media=kept_media,
        )

        results.append(
            {
                "path": rel_root,
                "name": proj["name"],
                "category": proj.get("category", "Engineering"),
                "repo_url": proj.get("repo_url", ""),
                "description": proj.get("description", ""),
                "studies": studies,
                "next_steps": proj.get("next_steps", []),
                "thumbnails": thumbs,
                "files_touched_24h": total_touched,
                "latest_age": latest_age,
                "latest_local": latest_local,
                "recent_files": trimmed_files,
                "_latest_mtime": latest_mtime,
            }
        )

    prune_stale_media(out_dir, kept_media)
    prune_stale_reports(out_dir, kept_reports)

    results.sort(
        key=lambda x: (x["files_touched_24h"] > 0, x["_latest_mtime"]),
        reverse=True,
    )
    for item in results:
        item.pop("_latest_mtime", None)
    return results


def render_markdown(payload: dict[str, Any]) -> str:
    meta = payload["meta"]
    convs = payload["conversations"]
    projects = payload["projects"]
    priorities = payload.get("priorities", [])
    stats = payload["stats"]

    lines = [
        f"# {meta['site_title']}",
        "",
        f"- **Updated:** {meta['generated_local']} ({meta['timezone_label']})",
        f"- **Window:** Last {meta['lookback_hours']} hours",
        f"- **Active Streams:** {stats['active_streams']} active, {stats['quiet_streams']} quiet, {stats['idle_recent']} recently finished",
        f"- **Workspace Output:** {stats['projects_touched']} projects touched ({stats['total_files_touched']} files updated · {stats['total_thumbnails']} plot thumbnails)",
        "",
        "> Public allowlisted view — personal conversations and private paths are excluded.",
        "",
    ]

    if priorities:
        lines.append("## Top Priorities & Progress")
        lines.append("")
        for idx, pr in enumerate(priorities, start=1):
            rank = pr.get("rank", idx)
            title = pr.get("title", "")
            status = pr.get("status", "")
            cat = pr.get("category", "")
            lines.append(f"### #{rank} — {title} *({cat} · {status})*")
            for b in pr.get("progress", []):
                lines.append(f"- **Done:** {b}")
            if pr.get("next"):
                lines.append(f"- **Next:** {pr['next']}")
            if pr.get("study_url") and pr.get("study_label"):
                lines.append(f"- **Study:** [{pr['study_label']}]({pr['study_url']})")
            lines.append("")

    lines.extend([
        "## Agent Streams",
        "",
    ])

    for heading, key, tag in [
        ("Actively Running", "active", "ACTIVE"),
        ("Running (Quiet / Waiting)", "quiet", "QUIET"),
        ("Recently Finished / Idle (24h)", "recent_idle", "IDLE"),
    ]:
        items = convs[key]
        if not items:
            continue
        lines.append(f"### {heading}")
        for c in items:
            lines.append(
                f"- **{c['title']}** — `{tag}` *(updated {c['age']}, {c['updated_local']})*"
            )
            if c.get("next_step"):
                lines.append(f"  - *Next step:* {c['next_step']}")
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
        if p.get("studies"):
            lines.append("")
            lines.append("**Studies & Reports:**")
            for st in p["studies"]:
                lines.append(f"- [{st['label']}]({st['url']})")
        if p.get("next_steps"):
            lines.append("")
            lines.append("**Next Steps:**")
            for step in p["next_steps"]:
                lines.append(f"- [ ] {step}")
        if p.get("thumbnails"):
            lines.append("")
            lines.append("**Plots & Figures:**")
            for th in p["thumbnails"]:
                lines.append(f"- [{th['caption']}]({th['src']}) *({th['size_kb']} KB WebP)*")
        if p["recent_files"]:
            lines.append("")
            lines.append("**Recent Files:**")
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
    priorities = payload.get("priorities", [])
    stats = payload["stats"]

    priority_cards: list[str] = []
    for idx, pr in enumerate(priorities, start=1):
        rank = pr.get("rank", idx)
        status = (pr.get("status") or "Active").strip()
        st_low = status.lower()
        st_cls = "badge-ok" if st_low in ("active", "shipped", "done") else ("badge-warn" if st_low in ("triage", "polishing") else "badge-muted")
        bullets_html = "\n".join(
            f'<li><span class="prio-check" aria-hidden="true">✓</span><span>{esc(b)}</span></li>'
            for b in pr.get("progress", [])
        )
        next_line = (
            f'<div class="prio-next"><span class="next-label">Next:</span> {esc(pr["next"])}</div>'
            if pr.get("next")
            else ""
        )
        study_btn = (
            f'<a class="study-link" href="{esc(pr["study_url"])}" target="_blank" rel="noopener noreferrer">{esc(pr.get("study_label") or "Open Study")} <span aria-hidden="true">↗</span></a>'
            if pr.get("study_url")
            else ""
        )
        priority_cards.append(
            f"""
            <article class="prio-card">
              <div class="prio-rank mono">#{rank}</div>
              <div class="prio-body">
                <div class="prio-top">
                  <div class="prio-heading">
                    <h3 class="prio-title">{esc(pr.get("title", ""))}</h3>
                    <span class="cat-pill">{esc(pr.get("category", ""))}</span>
                    <span class="badge {st_cls}">{esc(status.upper())}</span>
                  </div>
                  {study_btn}
                </div>
                <ul class="prio-list">{bullets_html}</ul>
                {next_line}
              </div>
            </article>"""
        )
    priorities_section_html = (
        f"""
    <section>
      <div class="sec-head">
        <h2>Top Priorities &amp; Progress</h2>
        <span class="sec-note">Ranked engineering focus areas · recent verified milestones &amp; next steps</span>
      </div>
      <div class="prio-list-wrap">
        {"".join(priority_cards)}
      </div>
    </section>"""
        if priority_cards
        else ""
    )

    def stream_rows(items: list[dict[str, Any]], badge_cls: str, badge_label: str) -> str:
        if not items:
            return ""
        out = []
        for c in items:
            next_html = (
                f'<div class="stream-next"><span class="next-label">Next:</span> {esc(c["next_step"])}</div>'
                if c.get("next_step")
                else ""
            )
            out.append(
                f"""
                <div class="stream-row">
                  <div class="stream-top">
                    <div class="stream-main">
                      <span class="badge {badge_cls}">{esc(badge_label)}</span>
                      <span class="stream-title">{esc(c['title'])}</span>
                    </div>
                    <div class="stream-meta mono">{esc(c['age'])} · {esc(c['updated_local'])}</div>
                  </div>
                  {next_html}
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
        primary_href = p["studies"][0]["url"] if p.get("studies") else p["repo_url"]
        name_html = (
            f'<a href="{esc(primary_href)}" target="_blank" rel="noopener noreferrer">{esc(p["name"])} ↗</a>'
            if primary_href
            else esc(p["name"])
        )
        repo_pill_html = (
            f'<a class="repo-pill" href="{esc(p["repo_url"])}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>'
            if p["repo_url"] and p["repo_url"] != primary_href
            else ""
        )

        # Studies & Interactive Reports link bar
        studies_html = ""
        if p.get("studies"):
            st_links = "\n".join(
                f'<a class="study-link" href="{esc(st["url"])}" target="_blank" rel="noopener noreferrer">{esc(st["label"])} <span aria-hidden="true">↗</span></a>'
                for st in p["studies"]
            )
            studies_html = f"""
              <div class="study-bar">
                <span class="study-bar-label">Studies &amp; Reports</span>
                <div class="study-links">{st_links}</div>
              </div>"""

        # Thumbnails gallery strip (only when project has real plots/figures)
        thumbs_html = ""
        if p.get("thumbnails"):
            fig_items = []
            for th in p["thumbnails"]:
                full_src = th.get("full_src") or th["src"]
                fw = th.get("full_width") or th["width"]
                fh = th.get("full_height") or th["height"]
                fig_items.append(
                    f"""
                    <figure class="thumb-card" data-src="{esc(th['src'])}" data-full="{esc(full_src)}" data-w="{fw}" data-h="{fh}" data-caption="{esc(p['name'] + ' — ' + th['caption'])}">
                      <div class="thumb-frame">
                        <img src="{esc(th['src'])}" alt="{esc(th['caption'])}" width="{th['width']}" height="{th['height']}" loading="lazy" decoding="async" />
                      </div>
                      <figcaption>
                        <span class="thumb-cap">{esc(th['caption'])}</span>
                        <span class="thumb-sz mono">{fw}×{fh}</span>
                      </figcaption>
                    </figure>"""
                )
            thumbs_html = f'<div class="thumb-strip">{"".join(fig_items)}</div>'

        # Next steps block
        next_html = ""
        if p.get("next_steps"):
            step_lis = "\n".join(
                f'<li><span class="step-arrow" aria-hidden="true">→</span><span>{esc(s)}</span></li>'
                for s in p["next_steps"]
            )
            next_html = f"""
              <div class="next-box">
                <div class="next-head">Next Steps</div>
                <ul class="next-list">{step_lis}</ul>
              </div>"""

        # Collapsible file drawer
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
            open_attr = " open" if touched <= 5 else ""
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
                  {repo_pill_html}
                </div>
                {badge_html}
              </div>
              <p class="card-desc">{esc(p['description'])}</p>
              {studies_html}
              {thumbs_html}
              {next_html}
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
      --accent-soft: rgba(30, 77, 140, 0.08);
      --accent-border: rgba(30, 77, 140, 0.22);
      --accent-2: #C84B28;
      --ok: #157F5B;
      --ok-soft: rgba(21, 127, 91, 0.11);
      --warn: #B45309;
      --warn-soft: rgba(180, 83, 9, 0.11);
      --shadow-sm: 0 1px 2px rgba(22, 27, 34, 0.04);
      --shadow-md: 0 8px 28px rgba(22, 27, 34, 0.08);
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
      --accent-soft: rgba(104, 164, 244, 0.11);
      --accent-border: rgba(104, 164, 244, 0.28);
      --accent-2: #F08056;
      --ok: #34D399;
      --ok-soft: rgba(52, 211, 153, 0.13);
      --warn: #FBBF24;
      --warn-soft: rgba(251, 191, 36, 0.13);
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.25);
      --shadow-md: 0 10px 28px rgba(0, 0, 0, 0.40);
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
      max-width: 1080px;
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
      max-width: 68ch;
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
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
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

    section {{ margin-bottom: 2.35rem; }}
    .sec-head {{
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      margin-bottom: 0.85rem;
      flex-wrap: wrap;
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

    /* Ranked Top Priorities & Progress */
    .prio-list-wrap {{
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }}
    .prio-card {{
      display: grid;
      grid-template-columns: 44px 1fr;
      gap: 0.9rem;
      align-items: start;
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent-2);
      border-radius: 12px;
      padding: 0.95rem 1.2rem;
      box-shadow: var(--shadow-sm);
    }}
    .prio-rank {{
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: var(--accent-soft);
      border: 1px solid var(--accent-border);
      color: var(--accent);
      font-weight: 700;
      font-size: 0.92rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }}
    .prio-body {{
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }}
    .prio-top {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }}
    .prio-heading {{
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
      min-width: 0;
    }}
    .prio-title {{
      margin: 0;
      font-size: 1.02rem;
      font-weight: 600;
      color: var(--ink);
    }}
    .prio-list {{
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.28rem;
    }}
    .prio-list li {{
      display: flex;
      align-items: baseline;
      gap: 0.48rem;
      font-size: 0.86rem;
      color: var(--ink-secondary);
      line-height: 1.48;
    }}
    .prio-check {{
      color: var(--ok);
      font-weight: 700;
      flex-shrink: 0;
    }}
    .prio-next {{
      font-size: 0.83rem;
      color: var(--ink);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.42rem 0.68rem;
      margin-top: 0.1rem;
    }}
    @media (max-width: 640px) {{
      .prio-card {{ grid-template-columns: 1fr; gap: 0.5rem; }}
    }}

    .streams-box {{
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }}
    .stream-row {{
      padding: 0.9rem 1.2rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }}
    .stream-row:last-child {{ border-bottom: none; }}
    .stream-top {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }}
    .stream-main {{
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-width: 0;
    }}
    .stream-title {{
      font-weight: 600;
      font-size: 0.95rem;
    }}
    .stream-meta {{
      font-size: 0.78rem;
      color: var(--ink-muted);
      white-space: nowrap;
    }}
    .stream-next {{
      font-size: 0.83rem;
      color: var(--ink-secondary);
      padding-left: 0.1rem;
    }}
    .next-label {{
      font-weight: 600;
      color: var(--accent);
      margin-right: 0.2rem;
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
      gap: 1.15rem;
    }}
    .project-card {{
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.35rem 1.55rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }}
    .project-card.is-hot {{
      border-left: 4px solid var(--accent);
    }}
    .project-card.is-cool {{
      opacity: 0.82;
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
    .repo-pill {{
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--ink-secondary);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      padding: 0.14rem 0.5rem;
      border-radius: 6px;
      white-space: nowrap;
    }}
    .repo-pill:hover {{
      border-color: var(--accent);
      color: var(--accent);
      text-decoration: none;
    }}
    .study-bar {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.7rem;
      padding: 0.6rem 0.8rem;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 10px;
    }}
    .study-bar-label {{
      font-size: 0.71rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ink-muted);
      white-space: nowrap;
    }}
    .study-links {{
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
    }}
    .study-link {{
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.81rem;
      font-weight: 600;
      color: var(--accent);
      background: var(--surface);
      border: 1px solid var(--accent-border);
      padding: 0.28rem 0.68rem;
      border-radius: 8px;
      box-shadow: var(--shadow-sm);
      transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
    }}
    .study-link:hover {{
      background: var(--accent-soft);
      border-color: var(--accent);
      transform: translateY(-1px);
      text-decoration: none;
    }}
    .card-title {{
      margin: 0;
      font-size: 1.16rem;
      font-weight: 600;
      line-height: 1.3;
    }}
    .card-desc {{
      margin: 0;
      font-size: 0.91rem;
      color: var(--ink-secondary);
      max-width: 88ch;
    }}

    /* Compact WebP Thumbnail Strip */
    .thumb-strip {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 0.85rem;
      margin-top: 0.1rem;
    }}
    .thumb-card {{
      margin: 0;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface-alt);
      overflow: hidden;
      cursor: zoom-in;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }}
    .thumb-card:hover {{
      transform: translateY(-2px);
      border-color: var(--accent);
      box-shadow: var(--shadow-md);
    }}
    .thumb-frame {{
      aspect-ratio: 16 / 10;
      background: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }}
    .thumb-frame img {{
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }}
    .thumb-card figcaption {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0.65rem;
      font-size: 0.76rem;
      border-top: 1px solid var(--border);
    }}
    .thumb-cap {{
      font-weight: 500;
      color: var(--ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }}
    .thumb-sz {{
      font-size: 0.69rem;
      color: var(--ink-muted);
      flex-shrink: 0;
    }}

    /* Next Steps Block */
    .next-box {{
      background: var(--accent-soft);
      border: 1px solid var(--accent-border);
      border-radius: 10px;
      padding: 0.75rem 1rem;
    }}
    .next-head {{
      font-size: 0.73rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--accent);
      margin-bottom: 0.4rem;
    }}
    .next-list {{
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.32rem;
    }}
    .next-list li {{
      display: flex;
      align-items: baseline;
      gap: 0.5rem;
      font-size: 0.86rem;
      color: var(--ink);
    }}
    .step-arrow {{
      color: var(--accent-2);
      font-weight: 700;
      flex-shrink: 0;
    }}

    .file-drawer {{
      border-top: 1px dashed var(--border);
      padding-top: 0.6rem;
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
      margin: 0.55rem 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.22rem;
    }}
    .file-list li {{
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      font-size: 0.79rem;
      padding: 0.25rem 0.5rem;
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
      font-size: 0.73rem;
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

    /* Lightbox Modal — High-DPI Zoomable Figure Inspector */
    .lightbox {{
      position: fixed;
      inset: 0;
      background: rgba(10, 14, 22, 0.84);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      z-index: 999;
      backdrop-filter: blur(4px);
    }}
    .lightbox.open {{ display: flex; }}
    .lightbox-inner {{
      width: 96vw;
      max-width: 1800px;
      height: 94vh;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: var(--shadow-md);
    }}
    .lightbox-bar {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem 0.9rem;
      padding: 0.6rem 0.95rem;
      border-bottom: 1px solid var(--border);
      font-size: 0.86rem;
      font-weight: 600;
      flex-shrink: 0;
    }}
    .lb-title-wrap {{
      display: flex;
      align-items: center;
      gap: 0.55rem;
      min-width: 0;
      flex-wrap: wrap;
    }}
    .lb-dims {{
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--ink-muted);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      padding: 0.14rem 0.45rem;
      border-radius: 6px;
    }}
    .lb-controls {{
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-wrap: wrap;
    }}
    .lb-controls .btn {{
      padding: 0.32rem 0.58rem;
      font-size: 0.76rem;
    }}
    .lb-controls .btn.active {{
      background: var(--accent);
      color: #FFFFFF;
      border-color: var(--accent);
    }}
    .lightbox-img-wrap {{
      flex: 1 1 auto;
      background: #FFFFFF;
      overflow: auto;
      padding: 0.85rem;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      cursor: zoom-in;
      user-select: none;
    }}
    .lightbox-img-wrap.is-zoomed {{
      justify-content: flex-start;
      cursor: grab;
    }}
    .lightbox-img-wrap.is-dragging {{
      cursor: grabbing;
    }}
    .lightbox-img-wrap img {{
      display: block;
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      margin: auto;
      image-rendering: auto;
    }}
    .lightbox-img-wrap.is-zoomed img {{
      max-width: none;
      max-height: none;
      margin: 0;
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
        <div class="kpi-label">Files &amp; Figures</div>
        <div class="kpi-val">{stats['total_files_touched']}</div>
        <div class="kpi-sub">{stats['total_thumbnails']} WebP thumbnails ({stats['total_media_kb']} KB total)</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Last Refreshed</div>
        <div class="kpi-val" style="font-size:1.3rem;padding-top:0.2rem;">{esc(meta['generated_short'])}</div>
        <div class="kpi-sub mono">{esc(meta['timezone_label'])} · Daily 9:00 AM</div>
      </div>
    </div>

    {priorities_section_html}

    <section>
      <div class="sec-head">
        <h2>Agent Streams</h2>
        <span class="sec-note">Allowlisted topics &amp; next steps · prompts &amp; private threads excluded</span>
      </div>
      <div class="streams-box">
        {all_streams_html}
      </div>
    </section>

    <section>
      <div class="sec-head">
        <h2>Project Activity (Last {meta['lookback_hours']}h)</h2>
        <span class="sec-note">Click any plot thumbnail to zoom · sorted by most recent workspace activity</span>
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

  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Plot preview">
    <div class="lightbox-inner">
      <div class="lightbox-bar">
        <div class="lb-title-wrap">
          <span id="lbCaption"></span>
          <span id="lbDims" class="lb-dims mono"></span>
        </div>
        <div class="lb-controls">
          <button class="btn" id="lbZoomOut" type="button" title="Zoom out (-)">−</button>
          <button class="btn active" id="lbFit" type="button" title="Fit to screen (0)">Fit</button>
          <button class="btn" id="lb100" type="button" title="Native 100% pixels (1)">100%</button>
          <button class="btn" id="lb150" type="button" title="150% zoom">150%</button>
          <button class="btn" id="lb200" type="button" title="200% zoom">200%</button>
          <button class="btn" id="lbZoomIn" type="button" title="Zoom in (+)">+</button>
          <a class="btn" id="lbRaw" href="#" target="_blank" rel="noopener noreferrer">Open Raw ↗</a>
          <button class="btn" id="lbClose" type="button">Close (Esc)</button>
        </div>
      </div>
      <div class="lightbox-img-wrap" id="lbWrap">
        <img id="lbImg" src="" alt="" draggable="false" />
      </div>
    </div>
  </div>

  <script>
    (function() {{
      const root = document.documentElement;
      const btn = document.getElementById('themeBtn');
      const saved = localStorage.getItem('digest-theme');
      const initial = saved === 'dark' ? 'dark' : 'light';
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

      const lb = document.getElementById('lightbox');
      const lbWrap = document.getElementById('lbWrap');
      const lbImg = document.getElementById('lbImg');
      const lbCap = document.getElementById('lbCaption');
      const lbDims = document.getElementById('lbDims');
      const lbRaw = document.getElementById('lbRaw');
      const lbClose = document.getElementById('lbClose');
      const btnFit = document.getElementById('lbFit');
      const btn100 = document.getElementById('lb100');
      const btn150 = document.getElementById('lb150');
      const btn200 = document.getElementById('lb200');
      const btnOut = document.getElementById('lbZoomOut');
      const btnIn = document.getElementById('lbZoomIn');

      let natW = 0, natH = 0;
      let zoomMode = 'fit'; // 'fit' or numeric scale (e.g. 1.0, 1.5, 2.0)

      function updateZoomButtons() {{
        [btnFit, btn100, btn150, btn200].forEach(function(b) {{ b.classList.remove('active'); }});
        if (zoomMode === 'fit') btnFit.classList.add('active');
        else if (Math.abs(zoomMode - 1.0) < 0.01) btn100.classList.add('active');
        else if (Math.abs(zoomMode - 1.5) < 0.01) btn150.classList.add('active');
        else if (Math.abs(zoomMode - 2.0) < 0.01) btn200.classList.add('active');
      }}

      function setZoom(mode) {{
        zoomMode = mode;
        if (mode === 'fit') {{
          lbWrap.classList.remove('is-zoomed');
          lbImg.style.width = '';
          lbImg.style.height = '';
        }} else {{
          const w = lbImg.naturalWidth || natW;
          const h = lbImg.naturalHeight || natH;
          lbWrap.classList.add('is-zoomed');
          if (w > 0 && h > 0) {{
            lbImg.style.width = Math.round(w * mode) + 'px';
            lbImg.style.height = Math.round(h * mode) + 'px';
          }}
        }}
        updateZoomButtons();
      }}

      document.querySelectorAll('.thumb-card').forEach(function(card) {{
        card.addEventListener('click', function() {{
          const fullSrc = card.getAttribute('data-full') || card.getAttribute('data-src');
          natW = parseInt(card.getAttribute('data-w') || '0', 10);
          natH = parseInt(card.getAttribute('data-h') || '0', 10);
          lbImg.src = fullSrc;
          lbImg.alt = card.getAttribute('data-caption') || '';
          lbCap.textContent = card.getAttribute('data-caption') || '';
          lbDims.textContent = (natW && natH) ? (natW + ' × ' + natH + ' px · lossless') : '';
          lbRaw.href = fullSrc;
          setZoom('fit');
          lb.classList.add('open');
        }});
      }});

      btnFit.addEventListener('click', function() {{ setZoom('fit'); }});
      btn100.addEventListener('click', function() {{ setZoom(1.0); }});
      btn150.addEventListener('click', function() {{ setZoom(1.5); }});
      btn200.addEventListener('click', function() {{ setZoom(2.0); }});
      btnIn.addEventListener('click', function() {{
        const cur = zoomMode === 'fit' ? 0.75 : zoomMode;
        setZoom(Math.min(3.0, Math.round((cur + 0.25) * 100) / 100));
      }});
      btnOut.addEventListener('click', function() {{
        if (zoomMode === 'fit') return;
        const next = Math.round((zoomMode - 0.25) * 100) / 100;
        setZoom(next <= 0.6 ? 'fit' : next);
      }});

      // Click image to toggle Fit <-> 100% native pixels (unless user dragged to pan)
      let dragging = false, moved = false, startX = 0, startY = 0, scrollL = 0, scrollT = 0;
      lbWrap.addEventListener('mousedown', function(e) {{
        if (zoomMode === 'fit') return;
        dragging = true; moved = false;
        startX = e.clientX; startY = e.clientY;
        scrollL = lbWrap.scrollLeft; scrollT = lbWrap.scrollTop;
        lbWrap.classList.add('is-dragging');
      }});
      window.addEventListener('mousemove', function(e) {{
        if (!dragging) return;
        const dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        lbWrap.scrollLeft = scrollL - dx;
        lbWrap.scrollTop = scrollT - dy;
      }});
      window.addEventListener('mouseup', function() {{
        if (!dragging) return;
        dragging = false;
        lbWrap.classList.remove('is-dragging');
      }});
      lbImg.addEventListener('click', function() {{
        if (moved) {{ moved = false; return; }}
        setZoom(zoomMode === 'fit' ? 1.0 : 'fit');
      }});
      lbWrap.addEventListener('wheel', function(e) {{
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const cur = zoomMode === 'fit' ? 0.85 : zoomMode;
        const next = Math.max(0.5, Math.min(3.0, Math.round((cur + (e.deltaY < 0 ? 0.25 : -0.25)) * 100) / 100));
        setZoom(next <= 0.6 ? 'fit' : next);
      }}, {{ passive: false }});

      function closeLb() {{ lb.classList.remove('open'); }}
      lbClose.addEventListener('click', closeLb);
      lb.addEventListener('click', function(e) {{ if (e.target === lb) closeLb(); }});
      document.addEventListener('keydown', function(e) {{
        if (!lb.classList.contains('open')) return;
        if (e.key === 'Escape') closeLb();
        else if (e.key === '0') setZoom('fit');
        else if (e.key === '1') setZoom(1.0);
        else if (e.key === '+' || e.key === '=') btnIn.click();
        else if (e.key === '-') btnOut.click();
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
    parser.add_argument(
        "--allow-empty-conversations",
        action="store_true",
        help="Allow --conversations-json to contain an empty conversations list without failing",
    )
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
        conv_path = Path(args.conversations_json)
        if not conv_path.is_file():
            raise SystemExit(f"ERROR: --conversations-json file not found: {conv_path}")
        raw_text = conv_path.read_text(encoding="utf-8").strip()
        if not raw_text:
            raise SystemExit(f"ERROR: --conversations-json file is empty: {conv_path}")
        idx = raw_text.find("{")
        if idx == -1:
            preview = raw_text[:120].replace("\n", " ")
            raise SystemExit(
                f"ERROR: --conversations-json does not contain a JSON object (got: {preview!r})"
            )
        try:
            parsed = json.loads(raw_text[idx:])
        except json.JSONDecodeError as exc:
            raise SystemExit(f"ERROR: --conversations-json is not valid JSON: {exc}") from exc
        if not isinstance(parsed, dict) or not isinstance(parsed.get("conversations"), list):
            raise SystemExit(
                "ERROR: --conversations-json must be a JSON object with a 'conversations' list"
            )
        raw_convs = parsed["conversations"]
        if not raw_convs and not args.allow_empty_conversations:
            raise SystemExit(
                "ERROR: --conversations-json has an empty 'conversations' list "
                "(pass --allow-empty-conversations or omit --conversations-json for a project-only update)"
            )

    convs = filter_conversations(
        raw_convs=raw_convs,
        allow_kw=cfg.get("conversation_allowlist_keywords", []),
        deny_kw=cfg.get("conversation_denylist_keywords", []),
        stream_rules=cfg.get("stream_next_steps", []),
        now_utc=now_utc,
        lookback_hours=lookback_hours,
        tz=tz,
    )

    projects = scan_projects(
        workspace=Path(args.workspace),
        out_dir=out_dir,
        projects_cfg=cfg.get("projects", []),
        exclude_dirs=set(cfg.get("exclude_dir_names", [])),
        exclude_exts=set(cfg.get("exclude_extensions", [])),
        max_thumbs=int(cfg.get("max_thumbnails_per_project", 3)),
        max_width=int(cfg.get("thumbnail_max_width", 640)),
        webp_quality=int(cfg.get("thumbnail_webp_quality", 82)),
        now_utc=now_utc,
        lookback_hours=lookback_hours,
        tz=tz,
    )

    all_thumbs = [t for p in projects for t in p.get("thumbnails", [])]
    stats = {
        "active_streams": len(convs["active"]),
        "quiet_streams": len(convs["quiet"]),
        "idle_recent": len(convs["recent_idle"]),
        "projects_total": len(projects),
        "projects_touched": sum(1 for p in projects if p["files_touched_24h"] > 0),
        "total_files_touched": sum(p["files_touched_24h"] for p in projects),
        "total_thumbnails": len(all_thumbs),
        "total_media_kb": sum(t["size_kb"] for t in all_thumbs),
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
        "priorities": cfg.get("priorities", []),
        "conversations": convs,
        "projects": projects,
    }

    md_text = render_markdown(payload)

    history_dir = out_dir / "history"
    history_dir.mkdir(parents=True, exist_ok=True)
    today_slug = payload["meta"]["date_slug"]
    (history_dir / f"{today_slug}.md").write_text(md_text, encoding="utf-8")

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
        f"({stats['total_files_touched']} files) | "
        f"{stats['total_thumbnails']} thumbnails ({stats['total_media_kb']} KB)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
