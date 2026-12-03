<p align="center">
  <img src="./assets/logo.svg" alt="Neon Christmas Spark" width="96" height="96" />
</p>

<h1 align="center">✦ NEON CHRISTMAS</h1>

<p align="center">
  <strong>25 days of merry building with Antigravity and Gemini 4 Neon</strong><br />
  <em>December 1 – December 25, 2026 · 1 Master Hub + 25 Open-Source Drops</em>
</p>

<p align="center">
  <a href="https://neon.grenda.ai"><strong>✦ Live Mission Control</strong></a> ·
  <a href="#-the-25-day-switchboard">25-Day Switchboard</a> ·
  <a href="#-quick-install">Install Plugin</a> ·
  <a href="#-obsidian-second-brain">Obsidian Second Brain</a>
</p>

---

## ✦ What This Is

Every day in December 2026, I'm building one real system, sharing what worked and what broke in public on LinkedIn, X, and Instagram, and shipping a public GitHub repo packaged as a **plug-and-play Antigravity plugin & open Agent Skill**.

The meta-goal: **bootstrap a 24/7 autonomous AI software factory**—one permanent upgrade per day—until it ships on its own on Christmas Day.

* **Zero clones, zero slop:** Every drop is either a compounding **Factory Organ** or a **Slightly Irresponsible Experiment** (paid agents, Raspberry Pi talking desk hardware, security red-teamers).
* **Compounding Obsidian Second Brain (`memory/`):** Open `memory/` directly in Obsidian. Antigravity's `SessionStart` hook loads distilled memory into every new session, and `neon-ship` updates and prunes the vault after every build.
* **1 Hub + Day-Agnostic Standalone Drops:** Day 1 **is** this Master Hub. Every additional build lives in its own clean public repo (`evanwgrenda/neon-<slug>`), declaratively indexed in [`registry/days.json`](./registry/days.json) (`days[]` + `drops[]`) with zero Git submodules—supporting **multiple drops in a single day** plus a **`banked` release buffer**.

---

## ✦ The 25-Day Switchboard

> `✦` Lit / Shipped · `◐` Building · `✧` Unlit / Queued *(auto-synced via `npm run sync`)*

<!-- NEON_SWITCHBOARD_START -->
**Progress:** `3 / 25` days lit (12%) · `6` drops shipped · `1` banked

| Day | Status | Drops Shipped / Planned | Act | Repos & Logs |
| :---: | :---: | :--- | :--- | :--- |
| 01 | `✦ LIVE ×2` | **Master Hub + Obsidian Second Brain + Social Factory** + **LA Rain — Live Weather & Flood Observatory** | Act I | [neon-christmas](https://github.com/evanwgrenda/neon-christmas) · [Live](https://neon.grenda.ai) · [Log](./memory/ship-logs/day-01-neon-christmas.md)<br />[neon-la-flood-tracker](https://github.com/evanwgrenda/neon-la-flood-tracker) · [Live](https://larain.grenda.ai) · [Log](./memory/ship-logs/day-01-la-flood-tracker.md) |
| 02 | `✦ LIVE ×2` | **3D Town Portfolio Builder (grenda.ai)** + **Antigravity Chrome Plugin** | Act I | [neon-3d-town-portfolio](https://github.com/evanwgrenda/neon-3d-town-portfolio) · [Live](https://grenda.ai) · [Log](./memory/ship-logs/day-02-3d-town-portfolio.md)<br />[neon-antigravity-chrome](https://github.com/evanwgrenda/neon-antigravity-chrome) · [Log](./memory/ship-logs/drop-antigravity-chrome.md) |
| 03 | `✦ LIVE ×2` | **GCP Secret Manager (Zero-Touch API Keys)** + **Neon Live Avatar (avatar.grenda.ai)** | Act I | [neon-gcp-secret-manager](https://github.com/evanwgrenda/neon-gcp-secret-manager) · [Log](./memory/ship-logs/day-03-gcp-secret-manager.md)<br />[neon-live-avatar](https://github.com/evanwgrenda/neon-live-avatar) · [Live](https://avatar.grenda.ai) · [Log](./memory/ship-logs/day-03-live-avatar.md) |
| 04 | `✧ UNLIT` | Neon Mirror | Act I | — |
| 05 | `✧ UNLIT` | Neon Bouncer | Act I | — |
| 06 | `✧ UNLIT` | Second Brain Context Router | Act I | — |
| 07 | `✧ UNLIT` | Async Night-Shift Loop | Act I | — |
| 08 | `✧ UNLIT` | Comment Scout | Act II | — |
| 09 | `✧ UNLIT` | 3-Agent Ship Crew | Act II | — |
| 10 | `✧ UNLIT` | Neon MCP Meter | Act II | — |
| 11 | `✧ UNLIT` | Multimodal Taste Judge | Act II | — |
| 12 | `✧ UNLIT` | 3-Tier Hybrid Token Router | Act II | — |
| 13 | `✧ UNLIT` | Audience Queue Drop #1 | Act II | — |
| 14 | `✧ UNLIT` | Audience Queue Drop #2 | Act II | — |
| 15 | `✧ UNLIT` | Ticket Killer (Vision & Anti-Scam Gate) | Act III | — |
| 16 | `✧ UNLIT` | Ticket Killer (Single-Use Card & Receipt) | Act III | — |
| 17 | `✧ UNLIT` | Pay-Per-Run Agent Gateway | Act III | — |
| 18 | `✧ UNLIT` | Raspberry Pi Talking Neon Desk Buddy | Act III | — |
| 19 | `✧ UNLIT` | Physical Ship Switch & Amber Star Sign | Act III | — |
| 20 | `✧ UNLIT` | Talking Pi Anti-Slop Desk Ornament | Act III | — |
| 21 | `✧ UNLIT` | Audience Hardware / Agent Wildcard | Act III | — |
| 22 | `✧ UNLIT` | Endurance Trial I: Self-Selected Build | Act IV | — |
| 23 | `✧ UNLIT` | Endurance Trial II: Self-Red-Teamed Ship | Act IV | — |
| 24 | `✧ UNLIT` | Christmas Eve Full Autonomy Rehearsal | Act IV | — |
| 25 | `✧ UNLIT` | Autonomous Christmas Drop + create-neon-studio | Act IV | — |

### ◐ Banked Release Buffer (1 Ready)

- **Neon Optimize (Guided App Optimization Loop)** (`neon-optimize`) — Interview-driven app optimization skill: inspects your repo, locks exact benchmarks & regression gates, and runs a baseline -> edit -> measure -> keep/revert loop (solo, /goal, or /swarm).
<!-- NEON_SWITCHBOARD_END -->

---

## ✦ Fork & Guided Setup (60-Second Interview)

Want to run your own AI software factory? You don't need to manually hunt down hardcoded handles, GCP projects, or domains:

1. **Fork & clone** this repo, then open it in **Google Antigravity** (or any Agent Skills-compatible IDE/CLI).
2. Prompt: **`"Interview me and set this up for my own stack"`**
3. The built-in [`setup-neon-studio`](./skills/setup-neon-studio/SKILL.md) skill will ask you 5 quick questions (GitHub handle, sprint length, cloud/hosting target, brand colors, clean slate vs. examples), automatically rewrite every config, validate the plugin, and help you deploy.

---

## ✦ Quick Install

### Install as a Native Antigravity Plugin

```bash
agy plugin install https://github.com/evanwgrenda/neon-christmas
```

This installs:
* **Lifecycle Hook (`hooks.json`):** Auto-injects a compact Second Brain digest (`MEMORY.md`, `TASTE.md`, recent ship logs) on `SessionStart`.
* **Always-On Rules (`rules/AGENTS.md`):** Enforces the 2027 Playbook and `TASTE.md` anti-slop rules.
* **Core Factory Skills (`skills/`):**
  * `neon-genesis` — Anti-Slop Gate, spec author, and standalone daily repo scaffolder
  * `neon-ship` — Plugin validator, GitHub publisher, Obsidian vault evolver, and Hub syncer
  * `neon-social` — LinkedIn fold formatter, URL-optimized X thread builder, and `1080×1350` Instagram neon carousel renderer
  * `neon-fork-ready` — Upgrades any repo with a tailored interactive Setup Interviewer before publishing
  * `setup-neon-studio` — Built-in 60-second onboarding interviewer for anyone who clones or forks this hub

### Clone & Open Locally

```bash
git clone https://github.com/evanwgrenda/neon-christmas.git
cd neon-christmas
npm run validate
npm run mission-control
```

Because `.agents/skills.json` points directly at `./skills`, cloning and opening this repo in Antigravity loads all skills with zero file duplication.

---

## ✦ Obsidian Second Brain

Open `neon-christmas/memory` directly via **Obsidian → Open folder as vault**:
* Warm-amber incandescent neon CSS snippet pre-installed at `memory/.obsidian/snippets/neon-christmas.css`.
* Start at [`memory/HOME.md`](./memory/HOME.md) → [`MEMORY.md`](./memory/MEMORY.md), [`TASTE.md`](./memory/TASTE.md), [`DECISIONS.md`](./memory/DECISIONS.md), and [`BACKLOG.md`](./memory/BACKLOG.md).
* Drop raw personal notes into `memory/private/` (gitignored by default—never pushed publicly).

---

## ✦ Mission Control

Launch the zero-build warm-amber web dashboard locally (or deploy `mission-control/` directly to GitHub Pages):

```bash
npm run sync
npm run mission-control
```

Includes:
1. **25-Node Switchboard (`✧` → `✦`)** with one-click install commands, live app URLs, and repo links.
2. **Live Obsidian Second Brain Reader** with wikilink navigation and tag filters.
3. **Social Pack Previewer** showing exact LinkedIn `...more` fold cutoffs, X threads, and rendered `1080×1350` Instagram neon carousels.
4. **First-Party Telemetry, GCP Spend & Cost Controls Dashboard** powered by `/t.js` + Firestore (`neon-christmas-2026`).

---

## ✦ Factory Commands

```bash
# Validate plugin.json, hooks.json, skills, and secret boundaries
npm run validate

# Scaffold a day-agnostic drop repo in ../drops/neon-<slug> (attach to any day OR --bank)
npm run scaffold -- --slug social-shipper --day 2 --title "Neon Social Shipper" --tagline "Direct LI/X/IG publisher"
npm run scaffold -- --slug pi-buzzer --bank --title "Pi Build Buzzer" --tagline "Physical desk buzzer"

# Reassign, bank, or ship a drop onto any calendar day (supports multiple drops per day)
npm run assign -- --slug pi-buzzer --day 2 --ship

# Generate social pack(s): daily rollup (--day) OR per-drop spotlight (--drop)
npm run social -- --day 1
npm run social -- --drop neon-christmas

# Regenerate README switchboard + Mission Control data bundle from registry/days.json & memory/
npm run sync
```

---

> *Personal creative sprint built on my own time. Code, opinions, and neon choices are my own.*
