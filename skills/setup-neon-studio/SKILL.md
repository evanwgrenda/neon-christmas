---
name: setup-neon-studio
description: >-
  Interactive onboarding interviewer for anyone who clones or forks this Neon Christmas repository.
  Activate automatically when a user opens a forked/cloned copy and asks to "set this up",
  "customize this for me", "configure my own studio", "run onboarding", or "make this mine".
  Interviews the user (5 quick questions) and rewrites all configs, branding, Obsidian Second Brain,
  Mission Control, and cloud deploy scripts for their own stack.
---

# `setup-neon-studio` — Interactive Fork Onboarding Interviewer

Welcome! You just cloned or forked **Neon Christmas**—an autonomous AI software factory with an Obsidian-native Second Brain, Mission Control dashboard, first-party Firestore telemetry, and a LinkedIn/X/Instagram asset pipeline.

Your job is to **interview the user** cleanly, then automatically customize the entire repository so it is 100% theirs—with zero leftover hardcoded references to `evanwgrenda`, `neon-christmas-2026`, or `grenda.ai`.

## Step 1: Interview the User (Keep It Fast & Friendly)

Ask these **5 questions** (use `ask_question` where multiple choice fits, and ask free-text details concisely in one turn):

1. **Identity & GitHub:**
   - What is your **name**, **GitHub handle**, and **sprint/studio name** (e.g., `my-ai-studio`, `30-days-of-agents`, or keep `neon-christmas`)?
2. **Sprint Length & Cadence:**
   - Keep the **25-day Advent switchboard**, or customize the number of nodes (e.g., 7, 14, 25, or 30 days) and start date?
3. **Hosting & Cloud Target:**
   - **Google Cloud Run + Firestore** (scales to zero, includes live Telemetry — ask for their GCP Project ID & region, recommending `us-west1` for custom domain support)
   - **GitHub Pages / Static only** (zero cloud setup, local/static Mission Control)
   - **Vercel / Other** (or local-only for now)
4. **Visual Brand & Theme (`memory/TASTE.md`):**
   - Keep the signature **Warm Amber Incandescent Neon** (`#070301` / `#FF7A1A` / `#FFF3D6`), OR customize to their own accent color/aesthetic?
5. **Second Brain & Sample Data:**
   - **Clean slate (Recommended):** Reset `registry/days.json` to `0 / N` lit, clear `memory/ship-logs/`, and seed `memory/MEMORY.md` + `BACKLOG.md` with their own goals?
   - **Keep Evan's Day 1 examples** as a reference while customizing configs?

## Step 2: Implement Their Custom Configuration

Based on their answers, automatically update:

1. **Manifest & Metadata:**
   - `plugin.json`: Update `name`, `displayName`, `author`, `homepage`, `repository`.
   - `package.json`: Update `name`, `description`, and `deploy` script (`--project <THEIR_GCP_PROJECT>` and `--region <THEIR_REGION>`).
   - `Dockerfile`: Update `ENV GCP_PROJECT=<THEIR_GCP_PROJECT>` (or omit if static-only).
   - `rules/AGENTS.md`: Update repo URL, telemetry `<script>` origin (their live Mission Control URL or remove if disabled), and personal disclaimer.
2. **Registry & Mission Control:**
   - `registry/days.json`: Set `project`, `tagline`, `owner`, `hubRepo`, `startDate`, and reset `days[]` / `drops[]` per their choice.
   - `mission-control/index.html` & `mission-control/styles.css`: Update title, GitHub header link, and color tokens if they chose a custom theme.
   - `scripts/serve-mission-control.mjs`: Update GitHub auto-discovery username (`evanwgrenda` → `<THEIR_GITHUB_HANDLE>`) and sprint start date filter.
   - `scripts/render-social.mjs`: Update footer handle (`@<THEIR_HANDLE>`), repo URLs, and hashtags.
3. **Obsidian Second Brain (`memory/`):**
   - If **Clean Slate**: Archive or clear `memory/ship-logs/day-01*` and `drop-*`, reset `memory/MEMORY.md` and `memory/BACKLOG.md` with their first 3 project ideas, and update `memory/TASTE.md` + `memory/.obsidian/snippets/neon-christmas.css` if they changed colors.
   - Keep `memory/private/.gitkeep` intact and gitignored.
4. **README & Sync:**
   - Update `README.md` links, install command (`agy plugin install https://github.com/<THEIR_HANDLE>/<THEIR_REPO>`), and attribution.
   - Run `npm run sync` and `npm run validate`.

## Step 3: Verify & Offer Launch

1. Confirm `npm run validate` passes with 0 errors.
2. Start Mission Control locally (`npm run mission-control`) so they can preview their customized factory immediately.
3. Offer the next 1-command actions:
   - Push to their own GitHub repo (`gh repo create <THEIR_HANDLE>/<THEIR_REPO> --public --source=. --push`)
   - Deploy live to Google Cloud Run (`npm run deploy`)
   - Open `memory/` in Obsidian and run `neon-genesis` on their first build!
