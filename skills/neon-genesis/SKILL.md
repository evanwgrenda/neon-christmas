---
name: neon-genesis
description: >-
  Start a new project, app, agent, or Neon Christmas drop cleanly. Activate automatically whenever the user
  starts a new conversation saying "let's build X", "start a new project", "create an app/site/plugin",
  or vets an idea from memory/ideas/. Handles Anti-Slop gating, Obsidian Second Brain linking,
  folder/repo scaffolding inside /Users/volpicel/AGY/drops/neon-<slug>/, and registry registration.
---

# `neon-genesis` — Anti-Slop Spec & Standalone Drop Scaffolder

Turn a rough idea seed in the Obsidian Second Brain (`memory/ideas/*.md` or `memory/BACKLOG.md`) into a sharp, non-slop specification and a ready-to-build day-agnostic Antigravity plugin repo at `../drops/neon-<slug>/`.

## Prerequisites

Before gating or scaffolding any idea, read:
1. `memory/MEMORY.md` — avoid repeating past mistakes and reuse proven patterns.
2. `memory/TASTE.md` — enforce visual, UX, and engineering standards.
3. `registry/days.json` — inspect active days, multi-drop counts, and the `banked` release buffer.

## Step 1: Run the Anti-Slop Gate

Score the candidate idea honestly across four criteria (1–5 each):

| Criterion | Pass Bar | Instant Red Flags |
| :--- | :--- | :--- |
| **Moat / Originality** | >= 4 | Generic CRUD clone, thin LLM wrapper, "chat with your PDF" |
| **Factory Value or Joy** | >= 4 | Neither compounds the factory nor sparks genuine builder delight |
| **1-Day Shippability** | >= 3 | Requires multi-week approvals or external blockers with no MVP path |
| **Open-Source Forkability** | >= 4 | Hardcoded personal secrets or cannot be installed as an Antigravity skill/plugin |

- **If it FAILS:** Do **not** flatter the idea. Explain specifically why it fails, offer **two concrete ways to sharpen it** into a real Factory Organ or Slightly Irresponsible Experiment, and—if rejected—append a concise entry to `signals/rejections.md` and set `status: rejected`.
- **If it PASSES:** Update the idea note frontmatter (`status: vetted`, `moat_score: <1-5>`) and proceed to Step 2.

## Step 2: Author `SPEC.md`

Present a crisp spec covering:
1. **One-line Hook** (3-second pitch).
2. **Release Target** (attach to a specific `--day <1-25>`—even alongside other drops on the same day—or queue into the `--bank` buffer).
3. **Architecture & Boundaries** (exact files, CLI/MCP/UI surface).
4. **Native Plugin Surface** (`plugin.json`, skill name, optional `hooks.json` or `rules/AGENTS.md`).
5. **Verification Gate** & **Hard/Soft Edges to Test**.

## Step 3: Scaffold the Day-Agnostic Repo

From the `neon-christmas/` Hub root, scaffold either directly onto a day (supports multiple drops per day!) or into the banked buffer:

```bash
# Attach directly to Day 2 (can be run multiple times for Day 2 with different slugs)
npm run scaffold -- \
  --slug social-shipper \
  --day 2 \
  --title "Neon Social Shipper" \
  --tagline "Direct LinkedIn, X, and Instagram publisher with dry-run & approval gates" \
  --category factory-organ

# OR build ahead into the banked buffer (no day assigned yet)
npm run scaffold -- \
  --slug pi-buzzer \
  --bank \
  --title "Pi Build Buzzer" \
  --tagline "Physical desk buzzer that celebrates stars and roasts broken builds" \
  --category hardware
```

This creates `../drops/neon-<slug>/`, initializes Git on `main`, stamps out `AGENTS.md` + `knowledge/index.yaml` (categorized `architecture/`, `decisions/`, `operations/`, `gotchas/` folders for progressive context disclosure across any tool), and adds the drop to `registry/days.json` without overwriting other drops on that day.

## Step 4: Verify Scaffold & Progressive Knowledge Index

```bash
node ./scripts/validate-plugin.mjs ../drops/neon-<slug>
```

Before writing feature code, populate `knowledge/architecture/overview.md` and `knowledge/index.yaml` with the agreed design boundaries so every future session reads `knowledge/index.yaml` first and loads only what it needs.
