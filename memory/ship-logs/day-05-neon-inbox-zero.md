---
type: ship-log
day: 5
drop: neon-inbox-zero
repo: evanwgrenda/neon-inbox-zero
status: shipped
shipped_at: 2026-12-07
tags:
  - neon-christmas
  - ship-log
  - day-05
  - mcp-app
  - gemini-decisions-api
---

# ✦ Day 05 — Neon Inbox Zero (`neon-inbox-zero`)

- **Repo:** https://github.com/evanwgrenda/neon-inbox-zero
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-inbox-zero`

## What Shipped
- **Full-Screen (`global`) & Side-Pane (`aux_pane`) Antigravity MCP App:** Learns your inbox rules once (`Setup`), scans 10,000+ Gmail messages into 4 bulk grouping modes (`By Category`, `Top Volume`, `Unsub Method`, `AI Confidence`), and exposes a sticky **Bulk Decision Bar**.
- **Calibrated `gemini-decision-1` Enrichment (0 Output Tokens):** Combines deterministic RFC 2369 / RFC 8058 parsing with sender-deduplicated Gemini Decisions API classification (`>= 0.92` safe-unsubscribe probability & `>= 0.85` confidence gating; VIPs, banking, security, and travel protected).
- **2-Step Safe Unsubscribe Engine & `AGY Unsub ⚡`:** Runs concurrent RFC 8058 one-click POSTs, queues web-form/CAPTCHA senders with one-click fallback + `ledger.jsonl`, and exports prioritized `P0`/`P1`/`P2` To-Dos to `TODOS.md` & `REPORT.html`.
