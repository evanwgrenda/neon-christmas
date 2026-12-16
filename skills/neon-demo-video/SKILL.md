---
name: neon-demo-video
description: >-
  Interactive interviewer and deterministic 60fps product demo video builder for X, Reels, Shorts, and LinkedIn.
  Use when the user wants to plan, capture, render, and QA a studio-grade product demo MP4—including
  prompt-to-app showcases, screen-recording cinematic zooms, or live web app walkthroughs—with
  warm-amber Neon Christmas taste and strict privacy/visual-QA gates.
---

# `neon-demo-video` — 60fps Product Demo Video Studio

Interviews the user in 5 fast questions, measures exact UI coordinates, captures clean high-DPI live app frames without exposing secrets or auth modals, renders a deterministic 60fps H.264 MP4, and runs mandatory frame-by-frame visual QA before delivery.

## Canonical Output Location & Visual Constitution (Mandatory)

- **Output Path:** Save **ALL** final videos and accompanying keyframes/assets to:
  ```text
  /Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/<slug>-demo.mp4
  ```
  Never leave final deliverables only in `/tmp/`, `scratch/`, `drops/`, or `.gemini/antigravity/brain/`. Always delete `/tmp/` scratch frames after encoding.
- **Visual Brand (`memory/TASTE.md`):** Default to warm amber incandescent neon in a quiet dark void (`#070301` void, `#160D08` surface, `#FFF3D6` core, `#FF7A1A` amber accent, `#B83800` ember halation, `#E8DDD2` body, `#8C7365` muted). **Never** use purple/cyan gradients, stock cyberpunk clichés, or cluttered text overlays.
- **Privacy & Secret Hygiene:** Never echo, log, screenshot, or render API keys, tokens, `.env` values, auth modals, or files from `memory/private/`.

---

## Phase 1: Fast 5-Question Interview

Use `ask_question` for structured picks (and plain text only if free-form paths/copy are needed). **Skip any question the user has already answered** in their prompt—never re-ask known details.

1. **Target Platform & Aspect Ratio**
   - `X (16:9 · 1920×1080)` *(Recommended for desktop/IDE/web demos)*
   - `Reels / Shorts (9:16 · 1080×1920)`
   - `LinkedIn (4:5 · 1080×1350)`
   - `Multi-format` *(render primary master first, then adapt crop/layout)*
2. **Demo Storyboard Archetype**
   - `Prompt → Build Zip → Sidebar/UI Zoom → Live App Showcase` *(Recommended for AI/agent builds)*
   - `Screen Recording Crop & Cinematic Zoom` *(polish an existing `.mov`/`.mp4` capture)*
   - `Live App Feature Walkthrough` *(smooth cursor + scroll tour of a running web app)*
3. **Assets & Inspiration**
   - Base screenshot(s) or screen recording path
   - Optional inspiration clip (`.mov`/`.mp4`) to match pacing/camera language
   - Live local or production URL to capture (if showcasing a live app)
4. **Copy & Beats**
   - Exact prompt text to type *(automatically clean up typos/casing while preserving voice)*
   - 3 crisp build-zip status lines *(e.g. `Scaffolding routes…`, `Wiring live telemetry…`, `Deploying preview…`)*
   - Zoom target UI element *(sidebar icon, button, badge, or panel)*
   - Target duration *(default `12–18s`)*
5. **Visual Treatment & Privacy Guardrails**
   - Confirm visual treatment: default `memory/TASTE.md` (`#070301` void + `#FF7A1A` amber glow, zero purple/cyan) or custom product palette.
   - Confirm privacy checklist: zero secrets, API keys, auth/login modals, personal emails, or `memory/private/` notes visible anywhere on screen.

---

## Phase 2: Inspiration & Coordinate Measurement

Never guess pixel coordinates or overlay placement blindly.

1. **Inspiration Breakdown (if provided):**
   Extract 5 evenly spaced keyframes from the reference clip and inspect every one with `read_file` to study pacing, framing, typography scale, and camera moves:
   ```bash
   DUR=$(/opt/homebrew/bin/ffprobe -v error -show_entries format=duration -of csv=p=0 "<ref.mp4>")
   mkdir -p /tmp/demo_ref_frames
   for i in 1 2 3 4 5; do
     T=$(awk -v d="$DUR" -v n="$i" 'BEGIN{printf "%.2f", (d/6)*n}')
     /opt/homebrew/bin/ffmpeg -y -ss "$T" -i "<ref.mp4>" -vframes 1 "/tmp/demo_ref_frames/ref_${i}.png"
   done
   ```
2. **Exact Bounding-Box Measurement:**
   Inspect the base screenshot(s) (via `read_file` + a quick Node/Python/Chrome measurement script) and record exact pixel coordinates `(x, y, w, h)` in source image space for:
   - Prompt input box *(plus inner padding and placeholder bounds so typed text masks/replaces placeholder cleanly with zero collision)*
   - Send / submit button *(exact center for pointer click + ripple)*
   - Zoom target icon / sidebar item *(exact center `(cx, cy)` so 2.5×–3.2× camera zoom locks dead-center)*
   - Main app viewport *(safe area for dashboard reveal and scroll)*

---

## Phase 3: Live App Capture & Privacy Scrubbing

Capture crisp, retina-grade screenshots of the live app using macOS headless Chrome:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new \
  --disable-gpu \
  --hide-scrollbars \
  --force-device-scale-factor=2 \
  --window-size=1920,1080 \
  --virtual-time-budget=6000 \
  --screenshot=/tmp/demo_live_app.png \
  "<APP_URL>"
```

- **Tall Pages for Smooth Scroll:** Increase `--window-size=1920,2400` (or capture via a small Node/CDP script) so Phase 4 can pan smoothly down a tall, razor-sharp dashboard image.
- **Zero Auth Modals / Live Data Injection:**
  - If the app requires an API key or auth cookie/header to render live data, fetch the JSON payload silently in Node/shell (using `gcp-secret-manager` or local `.env` without ever echoing secrets to stdout/logs) and inject the scrubbed data into a local render HTML or CDP `addScriptToEvaluateOnNewDocument` / `setExtraHTTPHeaders` hook.
  - Scrub any sensitive identifiers, tokens, private emails, or local debug banners before capture.
  - Inspect `/tmp/demo_live_app.png` with `read_file` to verify crisp typography, live data, and zero blocking modals.

---

## Phase 4: Deterministic 60fps Render Pipeline

Render deterministically at **60fps** using Node + HTML5 Canvas (or headless Chrome / SVG frame layers) piped directly or staged as PNG/rawvideo into `/opt/homebrew/bin/ffmpeg`.

### Canonical FFmpeg Encode Command

```bash
/opt/homebrew/bin/ffmpeg -y \
  -framerate 60 \
  -f rawvideo -pix_fmt rgba -s 1920x1080 -i pipe:0 \
  -c:v libx264 \
  -pix_fmt yuv420p \
  -crf 17 \
  -preset medium \
  -movflags +faststart \
  "/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/<slug>-demo.mp4"
```
*(When rendering PNG sequences to `/tmp/demo_frames/frame_%05d.png`, use `-framerate 60 -i /tmp/demo_frames/frame_%05d.png` and remove `/tmp/demo_frames` immediately after QA passes.)*

### Motion & Easing Recipes

Keep motion tactile, unhurried, and physically grounded:

| Beat | Timing | Motion Recipe |
| :--- | :--- | :--- |
| **1. Prompt Typing** | `~2.5–4.0s` | Mask base placeholder cleanly; type character-by-character with slight natural cadence jitter (`35–65ms/char`, brief pause on punctuation) + `1.8Hz` blinking `#FF7A1A` caret. |
| **2. Submit & Build Zip** | `~2.0–3.0s` | Smooth pointer glide to send button center, subtle press scale (`0.94`), amber click ripple (`#FF7A1A` ring expanding `8px → 36px`, opacity `0.85 → 0`), then cycle **3 crisp status lines** with subtle vertical slide + crossfade (`0.7–0.9s` each). |
| **3. Cinematic UI Zoom** | `~1.8–2.4s` | Cubic ease-in-out (`t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2`) camera zoom from `1.0×` to `2.5×–3.2×` anchored to the exact measured target `(cx, cy)`, clamped to frame bounds so no black edge leaks. |
| **4. Target Click & Reveal** | `~1.2–1.6s` | macOS cursor glides smoothly along a slight quadratic arc to `(cx, cy)`, fires an amber click ripple + soft glow pulse, then crossfades / slides cleanly into the live app viewport. |
| **5. Live App Showcase** | `~4.0–6.0s` | Hold `0.8s` on hero state, then smooth ease-in-out vertical dashboard scroll (`100–250px/s` max) pausing cleanly on the signature chart/feature, finishing with a `0.8–1.0s` quiet hold. |

### Scratch Cleanup
Delete all `/tmp/demo_*` frame directories and temporary captures once the final MP4 is verified in `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/`.

---

## Phase 5: Mandatory Visual QA & Delivery Gate

**Never deliver an uninspected video.** Before replying to the user:

1. **Stream & Spec Verification (`ffprobe`):**
   ```bash
   /opt/homebrew/bin/ffprobe -v error -select_streams v:0 \
     -show_entries stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_frames \
     -show_entries format=duration,size \
     -of default=noprint_wrappers=1 \
     "/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/<slug>-demo.mp4"
   ```
   Confirm:
   - `codec_name=h264`
   - `pix_fmt=yuv420p`
   - `r_frame_rate=60/1`
   - Exact target dimensions (`1920x1080`, `1080x1920`, or `1080x1350`)
   - Platform-friendly file size (typically `< 15 MB` for 12–18s at CRF 17)
2. **Keyframe Visual Audit (5–6 Frames Across Every Beat):**
   Extract one frame per beat (start/typing, build zip, mid-zoom, target click, live app hero, live app scrolled end) and inspect **EVERY** frame with `read_file`:
   ```bash
   mkdir -p /tmp/demo_qa
   for t in 1.5 4.0 6.5 8.5 11.0 14.0; do
     /opt/homebrew/bin/ffmpeg -y -ss "$t" \
       -i "/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/<slug>-demo.mp4" \
       -vframes 1 "/tmp/demo_qa/qa_${t}.png"
   done
   ```
   Verify on every frame:
   - Zero text overlap or placeholder collision
   - Zoom locks accurately onto the target element with no clipped edges
   - Cursor & ripple align with buttons
   - Zero auth modals, secrets, or off-brand purple/cyan artifacts
   - Clean up `/tmp/demo_qa` after inspection.
3. **Delivery:**
   Reply concisely with:
   - Clickable `file://` links to `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/` and `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/<slug>-demo.mp4`
   - Verified `ffprobe` spec summary (codec, pixel format, resolution, fps, duration, size)
   - Any next-step offer (e.g. re-cutting for 9:16 Reels/Shorts or pairing with `neon-social` copy).
