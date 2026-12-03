---
type: ship-log
day: 3
drop: gcp-secret-manager
repo: evanwgrenda/neon-gcp-secret-manager
status: shipped
shipped_at: 2026-12-03
tags:
  - neon-christmas
  - ship-log
  - day-03
  - gcp-secret-manager
  - security
---

# ✦ Day 03 — GCP Secret Manager for Antigravity (`neon-gcp-secret-manager`)

- **Repo:** https://github.com/evanwgrenda/neon-gcp-secret-manager
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-gcp-secret-manager`

## What Shipped
- **Zero-touch API keys for Antigravity & Google Cloud:** Store API keys in Google Cloud Secret Manager once and never copy-paste a key into chat, a repo, or `.env` again.
- **Pattern 1 — Direct Runtime Fallback:** Server code checks `process.env` → local `.env` → automatic GCP Secret Manager fetch (cached in memory, never logged).
- **Pattern 2 — Zero-Echo `.env` Hydration (`hydrate-env.sh`):** Refuses to run if `.env` is tracked by Git or missing from `.gitignore`, pulls secrets without exposing values on CLI `argv`, and writes `.env` atomically with `chmod 600`.
- **60-Second Guided Setup:** Bundled `setup-gcp-secret-manager` interview skill for forkers.
