# Operations Runbook — Neon Christmas Master Hub

## Everyday Factory Commands
```bash
# Validate plugin.json, hooks, skills, knowledge/index.yaml, and private boundary
npm run validate

# Sync registry/days.json + memory/ -> README.md switchboard + mission-control/data/hub-data.js
npm run sync

# Scaffold a new standalone drop repo in ../drops/neon-<slug>/ (with knowledge/index.yaml baked in)
npm run scaffold -- --slug <slug> --day <N> --title "<Title>" --tagline "<Tagline>"

# Deploy Mission Control + Telemetry + Admin API to Cloud Run (us-west1)
npm run deploy
```

## Cloud Infrastructure (`neon-christmas-2026`)
- **Cloud Run Region:** Always deploy to `us-west1` (`us-west2` rejects `DomainMapping`).
- **DNS Zone (`grenda-ai`):** Google Cloud DNS (`ns-cloud-b1..b4.googledomains.com`). Subdomains (`<slug>.grenda.ai`) map via CNAME `ghs.googlehosted.com.` + Cloud Run `DomainMapping`.
- **Secrets:** Stored in GCP Secret Manager (`GEMINI_API_KEY`, etc.); never echo or commit `.env`.

## Private Boundaries
- `memory/private/` is gitignored and enforced by `npm run validate`.
- Hub-only cross-chat radar state (`memory/private/hub-chat.json`, `hub-radar-state.json`, `chat-radar-digest.md`) never leaves the local machine.
