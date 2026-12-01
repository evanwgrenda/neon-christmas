---
type: ship-log
day: 1
date: 2026-12-01
slug: neon-christmas
title: Master Hub + Obsidian Second Brain + Social Factory
repo: https://github.com/evanwgrenda/neon-christmas
status: shipped
tags:
  - ship-log
  - day-01
  - act-1
---

# ✦ Day 01 Ship Log — Master Hub, Obsidian Second Brain & Social Factory

- **Date:** December 1, 2026
- **Repo:** `https://github.com/evanwgrenda/neon-christmas`
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-christmas`
- **Category:** Factory Organ (Act I: The Nervous System)

## What Shipped
1. **Master Hub Repo (`evanwgrenda/neon-christmas`):** Native Antigravity plugin with zero-duplication `.agents/skills.json` wiring, strict `plugin.json`, always-on `rules/AGENTS.md`, custom incandescent SVG logo, and a golden template (`templates/daily-repo/`) for Days 2–25.
2. **Self-Updating Obsidian Second Brain (`memory/`):** Open `memory/` directly as an Obsidian vault with a warm-amber glass-tube CSS snippet, `HOME.md` MOC, capped `MEMORY.md`, `TASTE.md`, `DECISIONS.md` (ADR-001–004), `BACKLOG.md`, seeded `ideas/`, atomic `patterns/`, and a gitignored `memory/private/` scratchpad. Wired to Antigravity via a live `SessionStart` hook (`hooks.json` → `scripts/session-context.mjs`).
3. **3 Core Factory Skills:** `neon-genesis` (Anti-Slop Gate + daily repo scaffolder), `neon-ship` (validation + GitHub release + Second Brain evolution + Hub sync), and `neon-social` (LinkedIn/X/Instagram formatter & visual renderer).
4. **Zero-Build Mission Control v1 (`mission-control/`):** Warm-amber dark-void dashboard featuring the 25-Node Switchboard (`✧` → `✦`), live Obsidian Second Brain browser, and visual Social Pack previewer (LinkedIn fold check, X thread cards, and Instagram carousel slides).
5. **Social Asset Factory (`scripts/render-social.mjs`):** Deterministically formats LinkedIn copy (killing broken Markdown + checking the 210-char `...more` fold), builds URL-optimized X threads, and renders `1080×1350` Instagram neon carousel JPEGs + a `1200×628` LinkedIn/X hero card using headless Chrome + `sips` with zero npm dependencies.

## What Worked Cleanly
- **Zero-duplication Antigravity packaging:** Keeping skills at root `skills/` and pointing `.agents/skills.json` at `skills` makes one repo work natively both as a local workspace and via `agy plugin install`.
- **No-submodule multi-repo architecture:** Keeping Days 2–25 in sibling folder `../days/neon-XX-<slug>/` and driving the Hub README + Mission Control from one `registry/days.json` file eliminates submodule pain completely.
- **Native HTML/CSS → Chrome headless → `sips` visuals:** True incandescent glass-tube glow (`text-shadow` / `box-shadow` halation) renders dramatically cleaner than programmatic Canvas/PIL drawing—with zero Node package bloat.

## Hard & Soft Edges Discovered
- **`agy` CLI PATH gap:** `agy` was not on `PATH` in the default shell, so relying solely on `agy plugin validate` would have broken local validation. Solved by writing `scripts/validate-plugin.mjs` to enforce the exact `plugin.json`, `hooks.json`, and `SKILL.md` rules locally and auto-invoke `agy plugin validate --strict` whenever installed.
- **2026 Social API Friction:** X's pay-per-use credit model charges ~13x more for tweets containing URLs (~\$0.20 vs ~\$0.015), and Instagram requires public HTTPS JPEG URLs + Business/Creator Meta Dev Mode. Separating Day 1 (deterministic draft + visual renderer) from Day 2 (`neon-02-social-shipper` direct OAuth publisher) keeps Day 1 fast and unlocks 1-command publishing for Days 3–25.

## Second Brain Delta
- Initialized [[MEMORY]], [[TASTE]], [[DECISIONS]] (`ADR-001`–`ADR-004`), [[BACKLOG]], and [[patterns/antigravity-plugins]].
- Next up for Day 2: [[ideas/social-shipper]].
