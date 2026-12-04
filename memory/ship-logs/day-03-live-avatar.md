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
  - latency
---

# ✦ Day 03 — Neon Live Avatar (`neon-live-avatar`)

- **Live App:** https://avatar.grenda.ai
- **Repo:** https://github.com/evanwgrenda/neon-live-avatar
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-live-avatar`
- **Hosting:** Google Cloud Run (`us-west1`, project `neon-christmas-2026`, revision `neon-live-avatar-00012-jrp`)

## What Shipped
- **Real-Time Interactive Talking-Head Avatar** powered by the **Gemini 4 Live API** (`gemini-4-live`), pluggable **Anam.ai WebRTC Audio Passthrough** (`cara-4`, 24 kHz PCM), **Google Cloud Native Live Avatars** (Vertex AI), and **Local WebGL2 + MediaPipe 478**.
- **Verified Cloned-Voice Hybrid Pipeline (`/record` Studio):** Enrolls a 24 kHz mono WAV sample + verbal consent recording via Google's Gemini Voices API (`POST /v1beta/voices`), then pairs `gemini-4-live` (real-time VAD, reasoning, barge-in) with streaming `gemini-3.8-flash-lite-tts` using the verified `voice_...` ID.
- **−41.29% Latency Optimization (`neon-optimize` Mode A loop, 4/4 kept):**
  - Pipelined cloned-TTS sentence prefetching (lookahead = 3) with strict ordered PCM drain, simultaneous multi-abort barge-in, and cached `GoogleGenAI` clients (**+28.44%**, inter-sentence gaps −83.3%).
  - Eager first-clause & soft phrase splitting on the opening chunk of each turn (**+11.71%**, unpunctuated TTFB −38.8%).
  - Overlapped `@anam-ai/js-sdk` dynamic import + preload with session-token HTTP fetch and parallel `AudioGraph` + Anam WebRTC + mic + WebSocket startup (**+4.97%**, cold Anam connect −27.1%).
  - 4 KB WAV header probe + mtime/size-keyed `MediaStore` cache + `WeakMap` system-prompt cache (**+2.22%**, eliminating multi-MB synchronous disk reads on `/api/health` and `/api/persona`).
- **Conversational Naturalness & Turn-Taking Optimization (`neon-optimize` Mode A loop, `37.67 → 100.00 pts`, 5/5 kept, zero latency regression):**
  - Barge-in race & backchannel guard: stops late `inputTranscription` finals during active generation and short backchannels (`"uh-huh"`, `"yeah"`, `"mm-hmm"`) from killing Evan's reply while preserving instant real barge-in.
  - Sample-rate-aware `220 ms` mic hangover at 48 kHz (fixing a 5× hardcoded quantum bug that chopped stop-consonants) + decaying `650 ms` Anam WebRTC acoustic echo-tail shield.
  - Conversational VAD defaults (`720 ms` silence tolerance, `140 ms` consonant prefix padding, `LOW` start/end sensitivity).
  - Abbreviation/ellipsis-safe TTS chunking (`Dr.`, `U.S.`, `Anam.ai`, `Well...`) + streaming PCM dead-silence trimming (`380 ms → 75.4 ms`) and `4 ms` clickless edge fades (`−99.5%` boundary clicks).
  - Playback-aligned `Speaking`/`Listening` state (holding through Anam's `550 ms` tail), clean subword/punctuation transcript merging, and conversational handoff + barge-in recovery prompt rules.
- **Conversational Polish & Public Visitor Mode:** Brief silent one-shot automatic intro on **Start Conversation**, warm-amber suggestion pills from standby, locked Public Visitor Mode with private GCS hydration and Secret Manager fallback (`[[day-03-gcp-secret-manager]]`), and Neon Telemetry (`https://neon.grenda.ai/t.js`).

## Hard & Soft Edges
- **Gemini 4 Live native voice replication requires Paid Quota Tier 3 (`WS 1008`):** Passing `voice_...` directly to `gemini-4-live` fails on Paid Tier 1/2, and passing inline `replicatedVoiceConfig` or invalid voice strings silently falls back to a ~200 Hz default voice. Running `gemini-4-live` for VAD/intelligence + pipelined `gemini-3.8-flash-lite-tts` for `voice_...` synthesis solves both while matching speaker pitch within <1 Hz.
- **Keep speaker mute active through Anam `'connecting'`:** When parallelizing Anam WebRTC connect with the Gemini Live WebSocket handshake, mute local speaker output during both `'connecting'` and `'streaming'` while buffering early PCM chunks so audio never plays twice.

## Related
- [[MEMORY]] · [[TASTE]] · [[DECISIONS]] · [[day-03-gcp-secret-manager]] · [[day-03-neon-optimize]]
