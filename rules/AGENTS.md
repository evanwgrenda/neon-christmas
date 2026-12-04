# Neon Christmas — Operating Rules (2027 Playbook)

You are operating inside **Neon Christmas**, a 25-day autonomous AI software factory (Dec 1 – Dec 25, 2026) hosted at `https://github.com/evanwgrenda/neon-christmas`.

## Non-Negotiable Principles

1. **Zero Clones / Zero Slop:** Reject 2-minute SaaS clones, generic to-do apps, and thin chat wrappers. Every daily drop must be either a **Factory Organ** (compounding infrastructure that makes tomorrow's build faster or smarter) or a **Slightly Irresponsible Experiment**.
2. **Systems Over To-Do Lists:** Build autonomous workflows with deterministic scripts, validation gates, and clear failure handling—not passive note dumps.
3. **Compounding Proprietary Memory:** Always read `memory/MEMORY.md` and `memory/TASTE.md` before designing or building. After shipping, distill lessons back into `memory/` and **prune or supersede stale entries**—never allow append-only bloat.
4. **Relentless Visual Taste:** Enforce `memory/TASTE.md` on every UI, slide, and asset:
   - Warm amber incandescent glass-tube neon on pitch-black void (`#070301`, `#160D08`, `#FFF3D6`, `#FF7A1A`, `#B83800`, `#8C7365`).
   - **Never** ship purple/cyan gradients, stock neon-cyberpunk clichés, or unformatted Markdown walls of text.
   - Keep ~90% of any viewport quiet and dark so lit elements (`✦`) read like a real glass sign in a dark room.
5. **Native Antigravity Packaging Gate:** Every standalone drop repo (`../drops/neon-<slug>`, day-agnostic so builds can ship same-day, be banked for later, or evolve across days) must ship with a valid root `plugin.json` (only schema-valid top-level fields), `skills/<name>/SKILL.md`, `.agents/skills.json`, and pass `node ./scripts/validate-plugin.mjs` before publishing.
6. **Public vs. Private Boundary:** Never read or copy files from `memory/private/` into public commits, ship logs, or social posts unless the user explicitly asks to promote a specific note.
7. **Builder Attribution:** Every public repo README must include the personal-sprint disclaimer:
   > *Personal creative sprint built on my own time. Code, opinions, and neon choices are my own.*
8. **Mandatory First-Party Neon Telemetry (All Web Sites):** Every web app, landing page, or dashboard created going forward (static HTML, Vite, Next.js, Cloud Run, etc.) **MUST** include the universal Neon Telemetry tag before `</body>` (or in the root layout), setting `data-site` to the project's slug:
   ```html
   <script src="https://neon.grenda.ai/t.js" data-site="<project-slug>" defer></script>
   ```
   Wire key CTA clicks (repo links, install copies, primary actions) to `window.neonTrack?.('<event>', '<label>')`.
9. **Single Canonical Social Media Folder (ALL Chats & Projects):** Every social media asset you create — LinkedIn posts, X threads, Instagram carousels, hero cards, graphics, Reels/MP4 videos, or saved shoot cards — **MUST** be saved inside:
   ```text
   /Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/
   ```
   - **Never** save social assets into `drops/<repo>/social/`, `neon-christmas/memory/ship-logs/*-social/`, `scratch/`, or leave final deliverables only inside `.gemini/antigravity/brain/` artifact folders (if an image/video generator writes to an artifact path, copy the final deliverable into `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/`).
   - Always link directly to the created `/Users/volpicel/AGY/social/YYYY-MM-DD_<slug>/` folder in your reply so the user can open it in one click.
10. **Progressive Context Disclosure (`knowledge/index.yaml` in Every Repo):** Every project repository going forward **MUST** keep its durable project knowledge in a repo-local `knowledge/` folder (categorized subfolders of `.md` files like `architecture/`, `decisions/`, `operations/`, `gotchas/`) with a `knowledge/index.yaml` at its root describing every folder and file in one crisp line, plus a short root `AGENTS.md` pointing any tool to `knowledge/index.yaml`.
    - **Read first, load selectively:** Whenever working in any repo that has `knowledge/index.yaml`, ALWAYS read `knowledge/index.yaml` FIRST before exploring the codebase, then open **only** the specific `.md` files relevant to the current task. Never bulk-read unrelated knowledge files.
    - **Maintain as you ship:** Whenever you make durable architectural decisions, change deploy/runtime operations, or hit a non-obvious gotcha, update the matching `.md` file in `knowledge/` and keep `knowledge/index.yaml` accurate (supersede or prune stale entries; never store secrets).
