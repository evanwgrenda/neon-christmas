---
name: neon-fork-ready
description: >-
  Make any GitHub repository fork-and-run ready by adding an interactive Setup Interviewer skill
  that interviews users who clone or fork the repo and automatically customizes code, configs,
  branding, cloud deploy targets, and docs for their own environment. Use before publishing any
  repo (or to upgrade existing repos) so followers can clone, answer 4-6 questions, and ship.
---

# `neon-fork-ready` — Turn Any Repo Into a Fork-and-Interview Experience

When someone clones or forks one of your public repos, they shouldn't have to hunt through 15 files replacing hardcoded handles, GCP projects, domains, or API keys. This skill retrofits (or scaffolds) any repository with a built-in **Interactive Onboarding Interviewer** skill so users open the repo in Antigravity (or any Agent Skills-compatible IDE/CLI), say *"Set this up for me"*, answer a few tailored questions, and get a working personalized implementation.

## Step 1: Audit the Target Repository

Scan the target repo (`.` or `../drops/<repo-name>`) for every owner-specific or environment-specific value:
1. **Identity & GitHub:** hardcoded GitHub username (`evanwgrenda`), display name (`Evan Grenda`), repo URLs, attribution/links.
2. **Cloud & Hosting:** GCP project IDs (`neon-christmas-2026`), regions (`us-west1`), Cloud Run service names, buckets, custom domains (`grenda.ai`), Vercel/Firebase configs.
3. **Secrets & APIs:** required environment variables (`GEMINI_API_KEY`, OAuth tokens, webhooks, telemetry URLs). Ensure a clean `.env.example` exists (never containing real secrets).
4. **Brand & Content:** color tokens (`TASTE.md`), titles/taglines, personal ship logs or sample data that a forker should reset cleanly.
5. **Runtime Prerequisites:** Node/Python/Docker/CLI tools required to run locally and deploy.

## Step 2: Generate `skills/setup-<slug>/SKILL.md` (The Interviewer)

Create a dedicated onboarding skill inside the target repo at `skills/setup-<slug>/SKILL.md` with:
- **Trigger description:** Activates whenever a user who cloned/forked the repo says *"set this up"*, *"customize this for me"*, *"configure this repo"*, *"onboarding"*, or *"how do I run this?"*.
- **Structured Interview (4–6 crisp questions, using `ask_question` when available or a single numbered list):**
  1. **Owner & Repo:** Name, GitHub handle, target repo name.
  2. **Hosting Target:** Google Cloud Run / Vercel / GitHub Pages / Local-only (and project ID / region if cloud).
  3. **Custom Domain & Telemetry:** Custom domain (or default cloud URL) + whether to keep/disable telemetry.
  4. **Project-Specific Choices:** Tailored to *this* repo (e.g., for a weather app: which city/region; for a social shipper: which platforms; for Mission Control: sprint length & brand theme).
  5. **Data Reset:** Keep demo/starter data vs. start fresh with a clean slate.
- **Deterministic Implementation Steps:**
  - Exact file-by-file replacement checklist for every hardcoded value found in Step 1.
  - Create `.env` from `.env.example` (never ask users to paste secrets into Git; guide them to Secret Manager or local `.env`).
  - Run the repo's smoke test / validator (`npm run validate` or project test command).
  - Offer next step: run locally, push to their own GitHub repo (`gh repo create`), or deploy live.

## Step 3: Wire Entry Points (`plugin.json`, `.agents/skills.json`, `README.md`)

1. **`plugin.json`:** Ensure `suggestedPrompts[0]` is a clear 1-click onboarding prompt, e.g.:
   `"Interview me and set up <Project Name> for my own GitHub, cloud, and preferences"`
2. **`.agents/skills.json`:** Confirm `{"entries": [{"path": "skills"}]}` exists so cloning and opening the repo discovers `skills/setup-<slug>/SKILL.md` automatically.
3. **`README.md`:** Add a prominent **"✦ Fork & Guided Setup (60-Second Interview)"** section near the top:
   ```markdown
   ## ✦ Fork & Guided Setup (60-Second Interview)

   1. Fork & clone this repo, then open it in **Google Antigravity** (or any Agent Skills-compatible tool).
   2. Prompt: **`"Set this up for me"`**
   3. The built-in `setup-<slug>` skill will interview you (GitHub handle, hosting target, domain, preferences), rewrite all configs automatically, validate the setup, and help you deploy.
   ```

## Step 4: Validate

Run the plugin validator against the updated repo:
```bash
node /Users/volpicel/AGY/neon-christmas/scripts/validate-plugin.mjs <target-repo-dir>
```
Confirm zero errors, no leaked secrets, and that `skills/setup-<slug>/SKILL.md` is discovered cleanly.
