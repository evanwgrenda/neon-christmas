---
type: memory
title: Institutional Memory
status: live
updated: 2026-12-03
line_budget: 300
tags:
  - neon-christmas
  - memory
---

# ✦ MEMORY — Compounding Builder Knowledge

> **Anti-Entropy Rule:** Keep this file under **300 lines**. Replace outdated facts in place rather than stacking duplicates. When any single topic exceeds ~15 lines, extract an atomic note under `patterns/` and leave a concise pointer + `[[wikilink]]`.

## Antigravity & Plugin Packaging
- **Zero-duplication layout** (`[[day-01-neon-christmas]]`, `[[patterns/antigravity-plugins]]`): `agy plugin install <github-url>` discovers components at repo root (`plugin.json`, `skills/<name>/SKILL.md`, `rules/AGENTS.md`, `hooks.json`). Point `.agents/skills.json` at `{"entries":[{"path":"skills"}]}` so local workspace loading and remote plugin installation share the exact same files.
- **Strict `plugin.json` fields** (`[[day-01-neon-christmas]]`): Only top-level fields (`name`, `displayName`, `version`, `description`, `logo`, `suggestedPrompts`, `author`, `homepage`, `repository`, `disabled`) are honored; unknown keys are silently dropped.
- **Lifecycle hooks** (`[[day-01-neon-christmas]]`): `hooks.json` must live at the plugin root (not inside `hooks/`). Handlers receive camelCase JSON on stdin and must return valid JSON on stdout (`injectSteps` with nested `systemMessage.systemMessage` for `SessionStart`). Always wrap hook scripts in `try/catch` returning `{}` on failure so a bad parse never breaks session startup.
- **Local validation fallback** (`[[day-01-neon-christmas]]`): `agy` CLI may not be on `PATH` in every shell; `scripts/validate-plugin.mjs` runs a strict local schema/frontmatter/secret validator and delegates to `agy plugin validate --strict` whenever `agy` is available.

## Architecture & Multi-Repo Discipline
- **No Git submodules + multi-drop architecture** (`[[day-01-neon-christmas]]`, `[[DECISIONS]]`): Keep `/Users/volpicel/AGY/` clean with no root `.git`. All standalone drops live in `/Users/volpicel/AGY/drops/neon-<slug>/` (plus `drops/personal-website`, `drops/larain`), **all social media assets (posts, carousels, graphics, Reels/videos) live in `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/`**, reference clones in `/Users/volpicel/AGY/scratch/`, and `/Users/volpicel/AGY/.agents/plugins.json` auto-loads `neon-christmas` (hooks, rules, skills) in every new Antigravity chat. Index all drops declaratively in `registry/days.json` (`days[]` + `drops[]`) via `npm run sync`.
- **Progressive Context Disclosure (`knowledge/index.yaml`)**: Every project repo keeps durable project knowledge in `knowledge/` (categorized `.md` folders + `knowledge/index.yaml` with 1-line descriptions) plus a root `AGENTS.md` pointer so it works with any AI tool. Agents MUST read `knowledge/index.yaml` first and load only the `.md` files needed for the current task.
- **Public vs. private vault boundary** (`[[day-01-neon-christmas]]`): `memory/` is a public Obsidian vault; `memory/private/` is gitignored and strictly excluded from commits, hooks, and social drafts.

## Social & Distribution Realities (2026)
- **LinkedIn** (`[[day-01-neon-christmas]]`): Personal publishing (`POST /rest/posts`, scope `w_member_social`) is self-serve (60-day token). Avoid raw Markdown `**bold**` (renders literally); keep hooks under ~210 chars to punch above the `...more` fold.
- **X (Twitter)** (`[[day-01-neon-christmas]]`): Official v2 API (`POST /2/tweets`, OAuth 2.0 PKCE) is pay-per-use credits (~\$0.015 text vs ~\$0.20 when a tweet includes a URL). Keep URLs out of Tweet 1 (place repo links in the closing reply) and never automate X via browser scraping.
- **Instagram** (`[[day-01-neon-christmas]]`): Graph API requires a Business/Creator account linked to a Facebook Page + publicly reachable HTTPS JPEG/video URLs (`POST /media` → `POST /media_publish`). Personal publishing works in Meta Dev Mode without App Review. Render `1080×1350` (4:5 portrait) JPEGs natively via headless Chrome + `sips`.

## 3-Tier Hybrid Model Stack
- **Local Grinder (Unlimited):** Indexing diffs, vault lint checks, repetitive test loops, private summarization.
- **Gemini 4 Hydrogen (Fast Executor):** Routine multi-file edits, boilerplate wiring, fast refactors.
- **Gemini 4 Neon (`high`/`xhigh` Architect & Verifier):** System architecture, hard debugging, multimodal UI taste reviews, security/red-team audits.

## Google Cloud Infrastructure (`neon-christmas-2026`, `us-west1`)
- **Live Mission Control:** `https://neon.grenda.ai` (Cloud Run, scales to zero, deploy via `npm run deploy`).
- **Universal First-Party Telemetry (Mandatory on ALL future sites):** Include `<script src="https://neon.grenda.ai/t.js" data-site="<slug>" defer></script>` on every web site/app built going forward (streams to Firestore `(default)` in `us-west1` and renders in Mission Control's Live Telemetry tab).
- **Cloud Run Region Rule (`us-west1`) & Cloud DNS (`grenda-ai`):** Always deploy Cloud Run services to `us-west1` (not `us-west2`, which rejects `DomainMapping`). Primary zone `grenda-ai` (`grenda.ai.`) lives in Google Cloud DNS on `neon-christmas-2026` (`ns-cloud-b1..b4.googledomains.com`), so new subdomains (`<slug>.grenda.ai` → `ghs.googlehosted.com.`) can be created automatically via `gcloud dns record-sets create` + Cloud Run `DomainMapping`. Mapped: `neon.grenda.ai` → `neon-mission-control`, `larain.grenda.ai` → `larain`, `avatar.grenda.ai` → `neon-live-avatar` (plus `grenda.ai` on Vercel).
- **Zero-Touch Secrets (`[[day-03-gcp-secret-manager]]`):** Store shared API keys (`GEMINI_API_KEY`, etc.) once in GCP Secret Manager (`neon-christmas-2026`) and load via direct runtime fallback or zero-echo `hydrate-env.sh` (`chmod 600`, never printed or committed).
- **Public Social Media Bucket:** `gs://neon-christmas-2026-media` (`allUsers:objectViewer`, ready for Day 2 Instagram Graph API HTTPS JPEG hosting).
- **Enabled APIs:** Cloud Run, Cloud Build, Artifact Registry, Cloud Storage, Firestore, Secret Manager, Cloud Scheduler.

## Hard & Soft Edges Observed
- *Day 1 (`[[day-01-neon-christmas]]`):* macOS ships `/Applications/Google Chrome.app` and `/usr/bin/sips` out of the box—enabling crisp zero-npm-dependency `1080×1350` Instagram neon slides and `1200×628` hero cards straight from HTML/CSS glass-tube glow templates.
- *Banked (`[[drop-antigravity-chrome]]`):* For high-throughput local MCP/WebSocket bridges (e.g. multi-MB Retina screenshots), avoid `lineBuf += chunk` O(n²) NDJSON rescans (use `Buffer.indexOf(0x0a)` on incoming chunks + `socket.setNoDelay(true)`), and send `chrome.tabs.sendMessage` directly with lazy `executeScript` fallback instead of pre-flight `cs_ping` round-trips.
- *Day 3 (`[[day-03-live-avatar]]`, `[[day-03-neon-optimize]]`):* `gemini-4-live` native voice replication requires Paid Tier 3 (`WS 1008`) and silently falls back to a ~200 Hz default voice on inline `replicatedVoiceConfig` or invalid voice IDs — pair `gemini-4-live` (VAD/barge-in/intelligence) with pipelined `gemini-3.8-flash-lite-tts` (lookahead=3 prefetch + eager first-clause split + streaming silence trim & 4 ms clickless fades) using an enrolled `voice_...` ID. For natural live turn-taking on WebRTC avatars (Anam), compute `AudioWorklet` speech hangover from actual hardware `sampleRate` (`~220 ms`, not fixed quanta), keep a decaying `~650 ms` acoustic echo-tail guard after local PCM drains, guard `inputTranscription` barge-in against active-generation finals & short backchannels, and read only a 4 KB WAV header slice (`mtimeMs:size`-cached) on hot REST endpoints.
