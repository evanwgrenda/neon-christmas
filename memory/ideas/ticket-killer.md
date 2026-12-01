---
type: idea
slug: ticket-killer
title: Ticket Killer (SMS Parking Ticket Payer)
status: seed
category: paid-agent
target_day: 15
target_act: 3
moat_score: 5
source: self
created: 2026-12-01
tags:
  - idea
  - act-3
  - paid-agent
  - vision
---

# ✦ Idea: Ticket Killer (`neon-ticket-killer`)

## Flow
1. Snap a photo of a parking ticket and text it via SMS/WhatsApp.
2. Gemini 4 Neon multimodal vision parses citation number, agency, amount, due date, and payment portal.
3. **Anti-Scam Gate:** Verifies the payment domain against a curated `.gov` municipal registry (`cities/`).
4. Texts back `PAY` / `FIGHT` / `REMIND` triage.
5. On `PAY`, mints a **single-use virtual card** locked to the exact dollar amount via Privacy.com MCP, executes checkout via headless Playwright, and texts back the receipt PDF.

## Community Hook
Modular `cities/` directory (`los-angeles-ladot.md`, `sf-sfmta.md`, `nyc-dof.md`) designed for open-source PRs.
