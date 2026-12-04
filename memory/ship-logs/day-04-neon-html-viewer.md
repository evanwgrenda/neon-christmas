---
type: ship-log
day: 4
drop: neon-html-viewer
repo: evanwgrenda/neon-html-viewer
status: shipped
shipped_at: 2026-12-04
tags:
  - neon-christmas
  - ship-log
  - day-04
  - mcp-app
  - html-viewer
---

# ✦ Day 04 — Native HTML Viewer (`neon-html-viewer`)

- **Repo:** https://github.com/evanwgrenda/neon-html-viewer
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-html-viewer`

## What Shipped
- **Native Click-to-View Antigravity MCP App:** Registers a native custom viewer for `.html` and `.htm` files via `com.google.antigravity/ui` `file` entrypoints — click any HTML file in Antigravity's tree, `Cmd+P`, or chat links to render it immediately in a side-panel tab.
- **Preview, Split & Source Modes + In-Place Save (`Cmd+S`):** Edit source live side-by-side with debounced preview updates, switch responsive viewports (`Full`, `1280px`, `768px`, `390×844`), and toggle live `Watch` auto-refresh.
- **Console & Error Drawer:** Captures `console.*`, uncaught exceptions, and CSP notices with one-click **Attach** to send errors straight to your next prompt.
- **Zero-Dependency Runtime:** Single-file `ui/viewer.html` + pure Node.js MCP stdio server (`server/mcp-server.mjs`).
