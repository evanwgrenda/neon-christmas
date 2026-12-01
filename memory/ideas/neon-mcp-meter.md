---
type: idea
slug: neon-mcp-meter
title: Neon MCP Meter (Gmail MCP Quota & Loop Guard)
status: seed
category: factory-organ
target_day: 10
target_act: 2
moat_score: 5
source: self
created: 2026-12-01
tags:
  - idea
  - act-2
  - mcp
  - google-cloud
---

# ✦ Idea: Neon MCP Meter (`neon-mcp-meter`)

## Context
Google's Nov 24, 2026 Gmail MCP GA (`gmailmcp.googleapis.com/mcp/v1` and `/mcp/v1self`) carries sharp operational gotchas:
- Standard tier (\$0) gives 5,000 req/day, but `search_threads` and `list_drafts` cost **10x** (500 searches/day max).
- Scaled tier (billing Apr 1, 2027) has zero free allowance.
- Failed MCP calls return HTTP 200 and still burn billable quota inside agent retry loops.

## Core Scope
- Local MCP proxy + Antigravity skill that tracks weighted daily budgets in real time.
- Automatic circuit breaker halting runaway retry loops before burning quota.
- Safe overnight triage mode pinned to `/mcp/v1self` (read/draft-only, no send).
