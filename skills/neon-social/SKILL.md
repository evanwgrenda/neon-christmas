---
name: neon-social
description: >-
  Multi-platform daily rollup and per-drop social formatter + visual asset generator for LinkedIn, X, and Instagram.
  Use when drafting or regenerating social posts for a full day (--day XX, rolling up 1..N drops)
  or an individual build (--drop <slug>), checking LinkedIn fold limits, building X threads,
  or rendering 1080x1350 Instagram neon carousels and 1200x628 hero cards.
---

# `neon-social` — Daily Rollup & Per-Drop Asset Factory

Supports **both** multi-drop daily rollups (avoiding LinkedIn's multi-post-per-day throttling) and standalone per-drop spotlights (ideal for X or individual repo launches).

## Canonical Output Location (Mandatory)

**ALL** generated social media posts, carousels, hero cards, graphics, and videos MUST be written to:

```text
/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/
```

Never write social assets into `memory/ship-logs/*-social/`, `drops/<repo>/social/`, `scratch/`, or leave them only inside `.gemini/antigravity/brain/`.

## Two Modes

1. **Daily Rollup (`--day <1-25>`):**
   - Aggregates all drops assigned to Day `XX` from `registry/days.json` + their per-drop ship logs.
   - Outputs to `/Users/volpicel/AGY/social/YYYY-MM-DD_day-XX/`.
   - When a day has 2+ drops, LinkedIn lists all builds cleanly in one post (putting all repo links in `linkedin-first-comment.txt`), X threads dedicate one tweet per build, and the `1080×1350` IG carousel showcases every drop shipped that day.
2. **Per-Drop Spotlight (`--drop <slug>`):**
   - Generates a dedicated LinkedIn post, X thread, 5-slide IG carousel, and `1200×628` hero card for one specific repo (`evanwgrenda/neon-<slug>`).
   - Works even if the drop is currently in the `banked` buffer!
   - Outputs to `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/`.

## Platform Rules
- **LinkedIn:** Converts `**bold**` to Unicode Sans-Serif Bold (no stray Markdown), enforces a `<= 210` char hook above the `...more` fold, and places repo URLs in `linkedin-first-comment.txt`.
- **X / Twitter:** Enforces `<= 280` chars per tweet, keeps Tweet 1 **URL-free** (protecting reach and avoiding X's higher ~\$0.20 URL-tweet API cost), and places repo links in the closing reply.
- **Instagram:** Renders `1080×1350` (4:5 portrait) warm-amber incandescent neon JPEGs + `1200×628` hero PNG via local headless Chrome + `sips`.
  - **Visual-First Brevity Gate (Mandatory):** Keep every slide radically clear in the **fewest possible words** and let the photo or single clean visual carry the screen. Target **1 headline + 1 crisp short line** per slide—never duplicate the same point across a paragraph, extra sub-cards, stage headers, and footer taglines, and strip decorative badges/pills/text-heavy progress bars so every slide breathes cleanly on mobile.

## Commands

```bash
# Daily rollup (covers 1 or multiple drops on Day XX)
npm run social -- --day 1

# Per-drop standalone pack (works for any shipped, building, or banked drop)
npm run social -- --drop neon-christmas

# Sync all generated packs into Mission Control Social Pack Studio
npm run sync
```

## Approval Gate (Always Required)
Never auto-publish silently. Inspect generated visuals, verify fold/character counts, preview in Mission Control's Social Pack Studio, and wait for explicit user approval before posting.
