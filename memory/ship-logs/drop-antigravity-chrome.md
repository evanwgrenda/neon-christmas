---
type: ship-log
day: null
date: 2026-12-02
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

- **Status:** `banked` (published to GitHub Dec 2, 2026 — held in the Banked Release Buffer ready to promote to any upcoming day via `npm run assign -- --slug antigravity-chrome --day <N> --ship`)
- **Public Repo:** `https://github.com/evanwgrenda/neon-antigravity-chrome`
- **Category:** Factory Organ
- **Related:** [[MEMORY]] · [[TASTE]] · [[DECISIONS]]

## What Shipped
- **Zero-Dependency Multi-Session Bridge & MCP Server:** Pure Node.js ESM (`>=20`) singleton bridge daemon (`~/.antigravity-chrome/bridge.sock`, `0600`) + pure-Node RFC 6455 loopback WebSocket server (`127.0.0.1:18792`) with strict `chrome-extension://[a-p]{32}` origin checks, 256-bit constant-time token auth, `TCP_NODELAY`, and linear-time chunked NDJSON framing (`server/ndjson.mjs`).
- **29-Tool MV3 Chrome Extension:** Controls your live, logged-in Google Chrome window with recursive open Shadow DOM & `all_frames: true` iframe refs (`f<frameId>_ref_<N>`), `chrome_batch` (1–20 steps in 1 round-trip), Set-of-Mark `annotate: true` & element-cropped `ref` screenshots, `chrome_upload_file`, `chrome_downloads`, `chrome_drag`, `chrome_handle_dialog`, `chrome_emulate`, text/JSON `chrome_read_network({ includeBody: true })`, standalone XSS-escaped HTML **Session Replay** (`chrome_session_replay`), and `chrome_history_search` / `chrome_bookmarks_search`.
- **Safety UX & Fork-Ready Packaging:** Shadow DOM active-control border with Pause/Stop pill, dark/light Side Panel & Popup dashboard, domain blocklist, sensitive-action confirmations, 45/45 passing tests, and `skills/setup-antigravity-chrome/SKILL.md` guided setup interviewer.

## What Worked Cleanly
- **Benchmark-driven profiling:** Profiling a 2 MiB screenshot revealed an O(n²) NDJSON rescan (~700ms → ~196ms after switching to `Buffer.indexOf(0x0a)` chunk scanning); direct `chrome.tabs.sendMessage` without pre-flight `cs_ping` cut healthy-tab IPC from 3 hops to 1; `chrome_batch` delivered an 8x–10x speedup over sequential calls.
- **Native Antigravity plugin packaging:** Zero-duplication root `plugin.json`, `.agents/skills.json`, `skills/`, and `rules/AGENTS.md` passed `validate-plugin.mjs` cleanly alongside 45/45 `node:test` suites.

## Hard & Soft Edges
- **Chrome unpacked reload:** Adding MV3 permissions (`webNavigation`, `downloads`, `history`, `bookmarks`, `all_frames: true`) requires a one-click Reload in `chrome://extensions`.
- **On-demand bridge daemon:** Auto-starts on the first `chrome_*` MCP call and shuts down after 10 minutes idle, so Chrome's extension console logs harmless `ERR_CONNECTION_REFUSED` while idle.
