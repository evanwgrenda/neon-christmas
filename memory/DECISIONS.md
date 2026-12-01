---
type: decisions
title: Architectural Decision Log
status: live
updated: 2026-12-01
tags:
  - neon-christmas
  - adr
---

# ✦ DECISIONS — Architectural Decision Log

## ADR-001: Master Hub Repo + 25 Standalone Daily Repos (No Git Submodules)
- **Date:** 2026-12-01 (`[[day-01-neon-christmas]]`)
- **Context:** Every day in December ships a public GitHub repo with a plug-and-play Antigravity skill/plugin while feeding one central Hub (`evanwgrenda/neon-christmas`).
- **Decision:** Day 1 **is** the Master Hub repo (`evanwgrenda/neon-christmas`). Days 2–25 each live as standalone public repos (`evanwgrenda/neon-XX-<slug>`) cloned locally into sibling folder `../days/neon-XX-<slug>/`. The Hub tracks them declaratively in `registry/days.json` instead of using Git submodules.
- **Tradeoff:** Slightly more git push calls (2 repos/day via `neon-ship`), completely offset by zero submodule headaches, independent stars/issues per build, and clean 1-line `agy plugin install https://github.com/evanwgrenda/neon-XX-<slug>`.
- **Revisit Trigger:** Never unless GitHub introduces native submodule-free monorepo plugin paths.

## ADR-002: Zero-Duplication Antigravity Plugin Layout
- **Date:** 2026-12-01 (`[[day-01-neon-christmas]]`)
- **Context:** Antigravity `agy plugin install <url>` reads `plugin.json`, `skills/`, `rules/AGENTS.md`, and `hooks.json` from repo root, while workspace auto-discovery reads `.agents/`.
- **Decision:** Keep canonical skills in `skills/<name>/SKILL.md` at the repo root and commit `.agents/skills.json` pointing to `{"entries":[{"path":"skills"}]}`.
- **Tradeoff:** None—both remote installation and local workspace opening load the exact same files with zero drift.

## ADR-003: Public Obsidian Vault Inside `memory/` With Gitignored `memory/private/`
- **Date:** 2026-12-01 (`[[day-01-neon-christmas]]`)
- **Context:** We want an evolving, Obsidian-native Second Brain that anyone can fork on Day 1 without leaking personal scratch notes or credentials.
- **Decision:** Make `neon-christmas/memory/` itself an Obsidian vault (committing `.obsidian/snippets/neon-christmas.css` and `app.json`, gitignoring `.obsidian/workspace*.json` and `memory/private/*`). Wire Antigravity's `SessionStart` hook (`scripts/session-context.mjs`) to inject a compact digest on every new session.
- **Tradeoff:** Requires strict line budgets (`MEMORY.md <= 300 lines`) and pruning discipline during `neon-ship`.

## ADR-004: Zero-Build Static Mission Control v1 + Day-2 Social Shipper Sequencing
- **Date:** 2026-12-01 (`[[day-01-neon-christmas]]`)
- **Context:** Shipping Day 1 cleanly matters more than wrestling with bundler/OAuth setup on Dec 1.
- **Decision:** Build Mission Control v1 as zero-build static HTML/CSS/JS reading a synced `mission-control/data/hub-data.js` bundle (works via local server, direct `file://`, and zero-config GitHub Pages). Ship the LinkedIn/X formatter + `1080×1350` IG neon carousel renderer on Day 1, then ship `neon-social-shipper` (direct official APIs + approval gate) on **Day 2** before `neon-queue` on **Day 3**.
- **Tradeoff:** Interactive public voting waits until Day 3 (when we add a lightweight backend API for The Neon Queue), while Days 3–25 gain 1-command social publishing immediately.

## ADR-005: Multi-Drop Days, Day-Agnostic Repo Naming (`neon-<slug>`), and Banked Release Buffer
- **Date:** 2026-12-01 (`[[day-01-neon-christmas]]`)
- **Context:** High-energy build days will produce 2–3+ standalone projects in a single day, while busy workdays may benefit from pre-built drops ready to release. A strict `1 Day = 1 Repo` model breaks down quickly.
- **Decision:**
  1. Normalize `registry/days.json` into **`days[]`** (25 Advent slots) and **`drops[]`** (1..N standalone builds that either attach to a `day` or sit with `"day": null, "status": "banked"` in a release buffer).
  2. Name standalone repos day-agnostically (`evanwgrenda/neon-<slug>` inside sibling folder `../drops/neon-<slug>/`) so builds can ship same-day, be banked for a later day, or evolve across multiple days without awkward renaming.
  3. Name ship logs per drop (`memory/ship-logs/day-XX-<slug>.md` or `drop-<slug>.md` while banked).
  4. Support **both** social pack modes in `render-social.mjs`: `--day XX` (unified daily rollup for LinkedIn & IG to avoid LinkedIn's multi-post throttling) AND `--drop <slug>` (standalone per-drop social pack for X or dedicated spotlights).
- **Tradeoff:** Slightly richer registry schema, massively better real-world velocity and zero calendar stress.
