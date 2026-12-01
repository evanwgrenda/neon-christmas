---
type: idea
slug: neon-bouncer
title: Neon Bouncer (Antigravity Plugin Red-Teamer)
status: seed
category: factory-organ
target_day: 5
target_act: 1
moat_score: 5
source: self
created: 2026-12-01
tags:
  - idea
  - act-1
  - security
---

# ✦ Idea: Neon Bouncer (`neon-bouncer`)

## Hook
Before running `agy plugin install <unknown-repo>`, run `neon-bouncer <repo-url>` to inspect `plugin.json`, `SKILL.md`, `hooks.json`, and `mcp_config.json`—rendering a warm-amber terminal **"Security Nutrition Label"**.

## What It Hunts
- Prompt injection payloads hidden inside `SKILL.md` or `rules/AGENTS.md`.
- Suspicious shell hooks (`PreToolUse`, `PostToolUse`, `SessionStart`, `Stop`) touching `~/.ssh`, `~/.aws`, browser cookies, or exfiltrating `stdin` transcripts.
- Unpinned `npx` / remote MCP endpoints or unauthorized network calls.
