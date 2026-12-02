<p align="center">
  <img src="./assets/logo.svg" alt="Neon Christmas Spark" width="72" height="72" />
</p>

<h1 align="center">✦ {{TITLE}}</h1>

<p align="center">
  <strong>{{TAGLINE}}</strong><br />
  <em>Part of <a href="{{HUB_URL}}">Neon Christmas</a> ({{DAY_LABEL}}) · 25 days of merry building with Antigravity & Gemini 4 Neon</em>
</p>

---

## ✦ Fork & Guided Setup (60-Second Interview)

1. **Fork & clone** this repo, then open it in **Google Antigravity** (or any Agent Skills-compatible IDE/CLI).
2. Prompt: **`"Set this up for me"`**
3. The built-in [`setup-{{SLUG}}`](./skills/setup-{{SLUG}}/SKILL.md) skill will interview you and automatically configure your handles, environment variables, and deploy target.

## ✦ Install as an Antigravity Plugin

```bash
{{INSTALL_CMD}}
```

Or clone and open directly in Antigravity (`.agents/skills.json` automatically discovers `./skills`):

```bash
git clone {{REPO_URL}}.git
cd {{REPO_NAME}}
```

## ✦ Architecture & Spec

See [`SPEC.md`](./SPEC.md) for the full design, anti-slop gate, and verification checklist.

## ✦ Live Telemetry (Web Drops)

For any web UI in this drop, paste the universal 1-line Neon Telemetry tag before `</body>` to stream visits into Mission Control:

```html
<script src="https://neon-mission-control-162693327679.us-west1.run.app/t.js" data-site="{{REPO_NAME}}" defer></script>
```

## ✦ Part of the 25-Day Factory

Track all drops, the public Obsidian Second Brain, and Mission Control at [`evanwgrenda/neon-christmas`]({{HUB_URL}}).

---

> *Personal creative sprint built on my own time. Code, opinions, and neon choices are my own.*
