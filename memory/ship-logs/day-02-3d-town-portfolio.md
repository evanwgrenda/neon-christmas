---
type: ship-log
day: 2
drop: 3d-town-portfolio
repo: evanwgrenda/neon-3d-town-portfolio
status: shipped
shipped_at: 2026-12-02
live_url: https://grenda.ai
tags:
  - neon-christmas
  - ship-log
  - day-02
  - 3d-town
  - swarm
---

# ✦ Day 02 — 3D Town Portfolio Builder (`neon-3d-town-portfolio`)

- **Live Site:** https://grenda.ai
- **Repo:** https://github.com/evanwgrenda/neon-3d-town-portfolio
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-3d-town-portfolio`

## What Shipped
- Rebuilt **grenda.ai** as an interactive, playable **3D isometric city portfolio** where every building is a clickable chapter of Evan's story (8 animated landmarks, cruising mini-cars, coastal waterfront, Day / Golden-Hour Sunset toggle, Spotlight Eye Mode `E`, and a 2D Atlas fallback).
- Packaged the entire `/swarm` blueprint and visual QA loop into a reusable **Antigravity plugin & Agent Skill** (`evanwgrenda/neon-3d-town-portfolio`) so anyone can turn their own resume or bio into a 3D town website.

## Key Lesson
- Pairing `/swarm` builder agents with a dedicated browser verifier agent that inspects desktop + mobile viewports catches 3D camera framing, clipping, and overlap glitches before launch.
