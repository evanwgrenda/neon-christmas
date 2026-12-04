# ✦ Neon Live Avatar (`avatar.grenda.ai`) — Social Copy & Visual Pack

- **Drop:** Day 03 — Neon Live Avatar (`evanwgrenda/neon-live-avatar`)
- **Live URL:** https://avatar.grenda.ai
- **Prepared:** December 3, 2026
- **Guardrail Check:** Zero raw Markdown (`**` / `*` / backticks) in post copy · Zero secrets or internal voice IDs · Personal-sprint disclaimer included · 100% verified build metrics

---

## LinkedIn Fold & Hygiene Verification

| Metric | Value | Status |
| :--- | :--- | :--- |
| **Hook above `...more` fold (Lines 1–3)** | **163 chars** (Line 1: 98 chars · Blank line · Line 3: 63 chars) | PASS (`< 210` char limit) |
| **Visible lines above fold** | **2 text lines** (3 lines incl. blank break) | PASS (clean on mobile & desktop) |
| **Total LinkedIn length** | **2,245 chars** | PASS (within 3,000 char limit) |
| **Raw Markdown (`*` or `` ` ``)** | **0** | PASS |
| **Hashtags** | **4** (`#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic`) | PASS (3–5 max) |

---

## 1. LinkedIn Post (`linkedin.txt`)

> Ready to copy-paste directly into LinkedIn. Pair with **either** `linkedin-hero-1200x628.png` (landscape product showcase) **or** `linkedin-f0-debug-1200x1350.png` (vertical 4:5 mobile feed graphic showing the `200 Hz → 132.6 Hz` F0 debug breakthrough).

```text
I built an AI twin of myself today — and on the first live run, it talked back in a woman's voice.

Zero errors. SETUP_OK. Then an acoustic pitch audit showed why.

You can talk to the finished version live right now at https://avatar.grenda.ai (Day 3 of Neon Christmas). Click Start Conversation, interrupt it mid-sentence, or tap a prompt pill — it streams 1152×768 HD WebRTC video in my real cloned voice, grounded strictly in my real bio and builds.

Three real problems we hit and solved today:

1. Uncanny WebGL mesh → Anam Audio Passthrough
Started with a client-side MediaPipe 478-landmark WebGL2 warp (416 tris). Fast 10ms lip-sync, weird rubbery mouth stretching. Switched to Anam.ai Audio Passthrough (cara-4), turned Anam's brain and voice completely off, and piped raw 24kHz Gemini audio straight into a photorealistic neural face at 51ms audio-to-frame sync.

2. The silent 200 Hz voice fallback
Inline Gemini voice replication returned SETUP_OK — then quietly dropped back to a 200.0 Hz female default because native Live replication requires Paid Tier 3. My voice sits at 131.9 Hz.

An acoustic F0 pitch audit caught it immediately and led to a real-time hybrid pipeline: gemini-4-live handles live mic VAD, persona grounding, and 1ms barge-in interrupts, streaming sentence clauses into gemini-3.8-flash-lite-tts with my consent-verified Gemini Voices API ID.

Result: 132.6 Hz output (0.7 Hz vocal match) at 1s opening TTFB.

3. Zero copy-paste API keys
Built a global Antigravity gcp-secret-manager skill along the way so GEMINI_API_KEY and ANAM_API_KEY pull automatically from Google Cloud Secret Manager on Cloud Run (us-west1) — never pasted into chats or repos.

Everything was built by parallel Antigravity /swarm agents (backend-voice, frontend-avatar, verifier, monitor) running on Gemini 4 Neon, locked down in visitor mode with private GCS voice assets so it politely deflects out-of-scope personal questions.

Try talking to my twin at https://avatar.grenda.ai — and cut it off mid-sentence to test the 1ms interrupt. What question should I test it with next?

Personal creative sprint built on my own time — code, opinions, and neon choices are my own.

#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic
```

### Optional LinkedIn First Comment

```text
Live demo: https://avatar.grenda.ai
Open-source repo: https://github.com/evanwgrenda/neon-live-avatar
Neon Christmas hub: https://github.com/evanwgrenda/neon-christmas
```

---

## 2. Instagram Caption (`instagram.txt`)

> Pairs with the 5-slide `1080×1350` 4:5 portrait carousel (`ig-slide-01.jpg` through `ig-slide-05.jpg`).

```text
I built an AI twin that talks in my real voice — and on the first test, it answered me in a stranger's 200 Hz female voice.

Zero errors. Just a silent fallback that an acoustic pitch audit caught right away.

Swipe through all 5 slides for the full Day 3 Neon Christmas build log:
01. Live twin running at avatar.grenda.ai
02. Why we ditched the 416-triangle WebGL face mesh for Anam.ai Audio Passthrough
03. The F0 pitch forensics (131.9 Hz real me vs 200.0 Hz fallback → 132.6 Hz hybrid clone, 0.7 Hz match)
04. The live stack on Cloud Run (gemini-4-live + streaming cloned TTS + 1152×768 WebRTC, 1s TTFB, 1ms barge-in)
05. How to test it live right now

Built end-to-end with parallel Antigravity /swarm agents on Gemini 4 Neon, with API keys pulled straight from Google Cloud Secret Manager.

Go talk to my twin at avatar.grenda.ai — and try interrupting it mid-sentence.

Personal creative sprint built on my own time — code, opinions, and neon choices are my own.

#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic #AI #VoiceAI
```

---

## 3. Visual Asset Inventory

| File | Dimensions | Format | Purpose |
| :--- | :--- | :--- | :--- |
| `linkedin-hero-1200x628.png` | `1200×628` | PNG | LinkedIn landscape hero card featuring live `avatar.grenda.ai` product screenshot + pipeline strip |
| `linkedin-f0-debug-1200x1350.png` | `1200×1350` | PNG | LinkedIn 4:5 mobile feed graphic showing the `200.0 Hz → 132.6 Hz` F0 forensics breakthrough + live stack |
| `ig-slide-01.jpg` | `1080×1350` | JPEG | Instagram Carousel Slide 1 — Hook cover with live glowing arched portrait from `avatar.grenda.ai` |
| `ig-slide-02.jpg` | `1080×1350` | JPEG | Instagram Carousel Slide 2 — The Visual Pivot (WebGL2 `416 tris` vs Anam Audio Passthrough `1152×768`) |
| `ig-slide-03.jpg` | `1080×1350` | JPEG | Instagram Carousel Slide 3 — Acoustic F0 Pitch Forensics (`131.9 Hz` vs `200.0 Hz` → `132.6 Hz`, `Δ 0.7 Hz`) |
| `ig-slide-04.jpg` | `1080×1350` | JPEG | Instagram Carousel Slide 4 — The Live Stack (`Mic 16kHz AEC` → `Gemini 4 Live` → `Cloned TTS` → `Anam cara-4 WebRTC`) |
| `ig-slide-05.jpg` | `1080×1350` | JPEG | Instagram Carousel Slide 5 — Try It Live CTA (`avatar.grenda.ai`) + Neon Christmas sprint note |
| `ig-reel-avatar.mp4` | `1080×1920` | MP4 (H.264/AAC) | Instagram Reel (9:16, 30fps) narrated in Evan's cloned voice, starting with animated Neon Christmas glass-tube ignition |
| `ig-reel-cover-1080x1920.jpg` | `1080×1920` | JPEG | Instagram Reel Cover Frame (9:16) matching warm-amber Neon Christmas aesthetic |

---

## 4. Short Instagram Reel Post Caption (`instagram-reel.txt`)

> Concise standalone caption (**605 chars**, zero raw Markdown, 5 hashtags) paired directly with `ig-reel-avatar.mp4` (`1080×1920`, narrated in Evan's cloned voice).

```text
In the future, you'll speak to your computer — not type.

With Google launching Gemini 4 Live, I asked Antigravity to build an avatar that looks like me, sounds like me, and knows everything it's learned about me.

The craziest part? It went straight into my Google Photos and pulled the exact headshot with the right dimensions and profile. Something simple — and another reason building with Antigravity is awesome.

Talk to my AI twin live at avatar.grenda.ai.

Personal sprint built on my own time — code and opinions are my own.

#NeonChristmas #Gemini4Live #GoogleAntigravity #VoiceAI #BuildInPublic
```
