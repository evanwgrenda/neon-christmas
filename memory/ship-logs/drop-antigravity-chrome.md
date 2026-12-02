---
type: ship-log
day: null
date: 2026-12-01
slug: antigravity-chrome
title: Antigravity Chrome Plugin
repo: https://github.com/evanwgrenda/neon-antigravity-chrome
status: banked
tags:
  - ship-log
  - banked
  - factory-organ
  - chrome
  - mcp
---

# ◐ Banked Drop — Antigravity Chrome Plugin

- **Status:** `banked` (completed Dec 1, 2026 — held in the Banked Release Buffer ready to assign to any upcoming day via `npm run assign -- --slug antigravity-chrome --day <N> --ship`)
- **Target Repo:** `https://github.com/evanwgrenda/neon-antigravity-chrome`
- **Local Plugin Source:** `~/.gemini/config/plugins/antigravity-chrome`
- **Category:** Factory Organ

## What Was Built
- **Live Chrome Control MCP Bridge & Plugin:** Lets Antigravity inspect, navigate, interact with, capture screenshots from, and debug console/network output in a real, logged-in Google Chrome browser.
- **Built-in Safety Controls:** Ref-based DOM perception (`chrome_read_page` / `chrome_find`), dedicated Antigravity tab group (`inAntigravityGroup`), and explicit user confirmation guardrails for sensitive actions.

## What Worked Cleanly
- Bundling MCP server config, `chrome-control` skill, and always-on safety rules (`rules/AGENTS.md`) as a single toggleable Antigravity plugin.

## Next Step
- Package clean public repo (stripping any local-only paths), validate via `validate-plugin.mjs`, push to `evanwgrenda/neon-antigravity-chrome`, and promote onto a calendar day when ready to announce.
