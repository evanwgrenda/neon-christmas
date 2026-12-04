---
name: neon-ship
description: >-
  End-to-end shipping pipeline for Neon Christmas (supports multiple drops per day and banked drops).
  Use when a build is complete and ready to validate, publish to GitHub (evanwgrenda/neon-<slug>),
  evolve the Obsidian Second Brain (memory/), assign to a day or banked buffer, sync Mission Control,
  and generate daily rollup and/or per-drop social packs.
---

# `neon-ship` — Validate, Evolve Second Brain & Ship Drop

Release any single drop—whether it's the sole build of the day, the 2nd/3rd drop on a high-energy day, or a pre-built drop queued into the `banked` release buffer.

## Step 1: Pre-Flight Validation Gate

Validate both the target drop repo and the Master Hub plugin:

```bash
node ./scripts/validate-plugin.mjs ../drops/neon-<slug>
node ./scripts/validate-plugin.mjs .
```

Confirm project tests pass, UI/assets match `memory/TASTE.md`, the repo includes a fork-ready onboarding interviewer (`skills/setup-<slug>/SKILL.md` — run `neon-fork-ready` if missing), the repo's durable `knowledge/index.yaml` and categorized `.md` files (`architecture/`, `decisions/`, `operations/`, `gotchas/`) are up to date and pruned, any web UI includes the universal Neon Telemetry tag (`<script src="https://neon.grenda.ai/t.js" data-site="<slug>" defer></script>`), and zero secrets or `memory/private/` paths are staged.

## Step 2: Publish Standalone Repo (`evanwgrenda/neon-<slug>`)

Inside `../drops/neon-<slug>/`:
1. Commit changes (`feat: ship <title>`).
2. Confirm with the user (unless authorized to auto-push) and create/push the public repo (or `--private` if banking ahead for a future reveal):
   ```bash
   gh repo create evanwgrenda/neon-<slug> --public --source=. --remote=origin --push \
     --description "✦ Neon Christmas: <tagline>"
   gh repo edit evanwgrenda/neon-<slug> --add-topic agy-plugin --add-topic neon-christmas
   ```

## Step 3: Evolve the Obsidian Second Brain (`memory/`)

1. **Create a per-drop ship log:**
   - If assigned to a day: `memory/ship-logs/day-XX-<slug>.md`
   - If banked ahead: `memory/ship-logs/drop-<slug>.md`
   - Include YAML frontmatter (`type: ship-log`, `day`, `slug`, `repo`, `status`, `date`, `tags`), What Shipped, What Worked, Hard & Soft Edges, and wikilinks (`[[MEMORY]]`, `[[TASTE]]`, `[[DECISIONS]]`).
2. **Distill & Prune `memory/MEMORY.md`:** Add durable lessons with `[[day-XX-<slug>]]` attribution, supersede outdated lines, keep under **300 lines**, and extract deep topics into `memory/patterns/`.
3. **Update `memory/TASTE.md` & `memory/DECISIONS.md`** as needed, and update `memory/ideas/<slug>.md` (`status: shipped` or `banked`).

## Step 4: Assign Drop & Sync Hub

Attach the drop to its calendar day (or bank it) and sync `README.md` + Mission Control:

```bash
# Ship on Day 02 (supports multiple drops on the same day!)
npm run assign -- --slug <slug> --day 2 --ship

# OR store in the Banked Buffer for a future day
npm run assign -- --slug <slug> --bank
```

(`assign` updates `registry/days.json` and automatically runs `npm run sync`.)

## Step 5: Generate Social Pack(s)

Choose daily rollup, per-drop spotlight, or both:

```bash
# Unified Daily Rollup (recommended for LinkedIn & IG carousel to avoid LinkedIn throttling)
npm run social -- --day 2

# Standalone Per-Drop Spotlight (great for standalone X threads or individual repo highlights)
npm run social -- --drop <slug>

# Sync Mission Control Social Pack Studio
npm run sync
```

## Step 6: Commit & Push Master Hub

Verify clean `git status`, commit (`ship(day-XX): add <slug> and evolve Second Brain`), and push `evanwgrenda/neon-christmas`.
