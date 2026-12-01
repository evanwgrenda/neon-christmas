---
type: idea
slug: social-shipper
title: Neon Social Shipper
status: vetted
category: factory-organ
target_day: 2
target_act: 1
moat_score: 5
source: self
created: 2026-12-01
tags:
  - idea
  - act-1
  - social
  - distribution
---

# ✦ Idea: Neon Social Shipper (`neon-social-shipper`)

## Hook
One CLI + Antigravity plugin that takes your daily ship log, shows an interactive preview, and—after explicit human confirmation—publishes directly to **LinkedIn (REST API)**, **X (v2 PKCE threads)**, and **Instagram (Graph API 1080×1350 carousels)**.

## Why It Passes the Anti-Slop Gate
- Eliminates 30+ minutes of daily copy/paste & LinkedIn formatting pain for Days 3–25.
- Solves real 2026 API friction (LinkedIn `Linkedin-Version` headers + image upload, X URL-cost optimization by placing repo links in the closing reply, Meta Dev Mode 2-step container carousel publishing).
- Instantly forkable by every dev building in public.

## Core Scope
- `--dry-run` default; requires `--confirm` to hit live APIs.
- Local keychain / `.env` credential doctor (`neon-social doctor`) showing token TTLs (warns 10 days before LinkedIn's 60-day token expiry).
- Publishes LinkedIn post + hero image, X thread (chained `in_reply_to_tweet_id`), and IG `CAROUSEL` container from hosted HTTPS JPEG URLs.
- Writes returned post URLs straight back into `registry/days.json`.

## Links
- [[MEMORY]] · [[TASTE]] · [[DECISIONS]] · [[BACKLOG]]
