# Architecture Overview — Neon Christmas Master Hub

## Workspace Layout (`/Users/volpicel/AGY/`)
- `neon-christmas/` — Master Hub plugin, Mission Control (`mission-control/`), Admin API (`scripts/admin-api.mjs`), Obsidian Second Brain (`memory/`), and factory scripts (`scripts/`).
- `drops/neon-<slug>/` — Day-agnostic standalone drop repos (no Git submodules; declaratively indexed in `registry/days.json`).
- `social/YYYY-MM-DD_<slug>/` — Single canonical folder for all LinkedIn, X, Instagram, hero card, and video assets.
- `scratch/` — Temporary clones and experiments.
- `.agents/plugins.json` — Auto-loads `neon-christmas` (rules, hooks, skills) in every new Antigravity chat inside `/Users/volpicel/AGY/`.

## Core Components
- **Mission Control (`https://neon.grenda.ai`):** Zero-build static dashboard (`mission-control/index.html`, `styles.css`, `app.js`) served by `scripts/serve-mission-control.mjs` on Cloud Run (`us-west1`).
- **Admin Console (`https://neon.grenda.ai/admin`):** Protected telemetry, GCP spend, approaching-limits alerting, and cost controls backed by `scripts/admin-api.mjs` + `registry/cost-controls.json` + Firestore.
- **First-Party Telemetry (`/t.js`, `/api/track`):** Zero-cookie pageview and CTA event collector shared across all `*.grenda.ai` sites.
- **Lifecycle Hooks (`hooks.json`):** `SessionStart` (`scripts/session-context.mjs`) injects compact Second Brain context; `PreInvocation` (`scripts/chat-radar.mjs --hook`) provides hub-only cross-chat delta awareness gated strictly to the private `memory/private/hub-chat.json` ID.
