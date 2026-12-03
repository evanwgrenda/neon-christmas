---
type: ship-log
day: 3
drop: live-avatar
repo: evanwgrenda/neon-live-avatar
status: shipped
shipped_at: 2026-12-03
live_url: https://avatar.grenda.ai
tags:
  - neon-christmas
  - ship-log
  - day-03
  - gemini-live
  - avatar
---

# ✦ Day 03 — Neon Live Avatar (`neon-live-avatar`)

- **Live App:** https://avatar.grenda.ai
- **Repo:** https://github.com/evanwgrenda/neon-live-avatar
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-live-avatar`
- **Hosting:** Google Cloud Run (`us-west1`, project `neon-christmas-2026`)

## What Shipped
- **Real-Time Interactive Talking-Head Avatar** powered by the **Gemini 4 Live API** (`gemini-4-live`) and Anam.ai audio passthrough, rendered live from a real headshot photograph.
- **Bidirectional PCM Audio + Natural Barge-In:** Streams 16 kHz Int16 PCM microphone input over WebSockets with server-side VAD (`START_OF_ACTIVITY_INTERRUPTS`), browser AEC/NS/AGC, and instant 24 kHz playback buffer flush on interruption.
- **Dynamic Knowledge Grounding:** Parses `KNOWLEDGE_BASE_PATH` dynamically with strict first-person grounding and polite out-of-scope deflection.
- **Zero-Touch Secrets:** Loads `GEMINI_API_KEY` automatically via GCP Secret Manager fallback (`neon-gcp-secret-manager`).
