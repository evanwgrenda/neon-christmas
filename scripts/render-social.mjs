#!/usr/bin/env node
/**
 * Neon Christmas Social Pack & Visual Renderer (Multi-Drop + Per-Drop Edition)
 * Supports TWO modes:
 *   1. Daily Rollup:      node ./scripts/render-social.mjs --day 1
 *      -> outputs memory/ship-logs/day-01-social/ (rolls up 1..N drops shipped that day)
 *   2. Per-Drop Spotlight: node ./scripts/render-social.mjs --drop social-shipper
 *      -> outputs memory/ship-logs/drop-social-shipper-social/ (standalone repo pack, works even if banked)
 *
 * Zero npm dependencies: renders HTML/CSS glass-tube neon via local Chrome/Chromium + macOS sips.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

function toUnicodeBold(str) {
  let out = '';
  for (const ch of str) {
    const code = ch.codePointAt(0);
    if (code >= 65 && code <= 90) out += String.fromCodePoint(0x1d5d4 + (code - 65));
    else if (code >= 97 && code <= 122) out += String.fromCodePoint(0x1d5ee + (code - 97));
    else if (code >= 48 && code <= 57) out += String.fromCodePoint(0x1d7ec + (code - 48));
    else out += ch;
  }
  return out;
}

function formatForLinkedIn(rawText) {
  return rawText
    .replace(/\*\*([^*]+)\*\*/g, (_, inner) => toUnicodeBold(inner))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function measureLinkedInFold(formattedText) {
  const lines = formattedText.split(/\r?\n/);
  const firstTwo = lines.slice(0, 2).join('\n');
  const firstParagraph = formattedText.split(/\n\n/)[0] || '';
  const foldSample = firstParagraph.length <= firstTwo.length ? firstTwo : firstParagraph;
  return {
    hookChars: foldSample.length,
    limit: 210,
    passesFold: foldSample.length <= 210,
    preview: foldSample
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractMarkdownBullets(md, headingPattern) {
  const regex = new RegExp(`^##\\s+${headingPattern}[\\s\\S]*?(?=^##\\s+|$(?![\\r\\n]))`, 'im');
  const m = md.match(regex);
  if (!m) return [];
  return m[0]
    .split(/\r?\n/)
    .filter((l) => /^\s*(?:[-*]|\d+\.)\s+/.test(l))
    .map((l) =>
      l
        .replace(/^\s*(?:[-*]|\d+\.)\s+/, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a)
        .replace(/`([^`]+)`/g, '$1')
        .trim()
    );
}

function readDropShipLog(drop) {
  if (drop.shipLog) {
    const abs = path.join(HUB_ROOT, drop.shipLog);
    if (fs.existsSync(abs)) return fs.readFileSync(abs, 'utf8');
  }
  if (drop.day) {
    const dayPad = String(drop.day).padStart(2, '0');
    for (const candidate of [`day-${dayPad}-${drop.slug}.md`, `day-${dayPad}.md`, `drop-${drop.slug}.md`]) {
      const p = path.join(HUB_ROOT, 'memory', 'ship-logs', candidate);
      if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
    }
  } else {
    const p = path.join(HUB_ROOT, 'memory', 'ship-logs', `drop-${drop.slug}.md`);
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  return '';
}

function clampTweet(text, max = 278) {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function buildSingleDropContent(drop, dayEntry, shipLogMd, mode) {
  const dayNum = drop.day || dayEntry?.day || null;
  const dayPad = dayNum ? String(dayNum).padStart(2, '0') : 'BANK';
  const dayBadge = dayNum ? `DAY ${dayPad} / 25` : 'BANKED DROP';
  const actBadge = (dayEntry?.act || drop.category || 'NEON CHRISTMAS').toUpperCase();
  const repoUrl = drop.repoUrl || `https://github.com/evanwgrenda/${drop.repoName}`;
  const installCmd = drop.installCmd || `agy plugin install ${repoUrl}`;

  const shipped = extractMarkdownBullets(shipLogMd, 'What Shipped');
  const worked = extractMarkdownBullets(shipLogMd, 'What Worked');
  const broke = extractMarkdownBullets(shipLogMd, 'Hard\\s*&\\s*Soft\\s*Edges');

  const topShipped = (shipped.length ? shipped : drop.highlights || []).slice(0, 4);
  const topWorked = worked[0] || 'Zero-duplication Antigravity plugin packaging + deterministic scripts worked cleanly.';
  const topEdge = broke[0] || 'Real-world CLI and API edges caught early and documented in memory/MEMORY.md.';

  const hookLine1 =
    mode === 'drop'
      ? `**✦ Neon Christmas Drop: ${drop.title}**`
      : `**✦ Neon Christmas · Day ${dayPad} / 25 is live.**`;
  const hookLine2 =
    mode === 'drop'
      ? `Open-sourced standalone repo + plug-and-play Antigravity plugin.`
      : `${drop.title} — open-sourced and plug-and-play.`;

  const linkedinRaw = [
    hookLine1,
    hookLine2,
    '',
    `${drop.tagline}`,
    '',
    '**What shipped:**',
    ...topShipped.map((item) => `✦ ${item}`),
    '',
    '**What worked:**',
    topWorked,
    '',
    '**Hard edge discovered:**',
    topEdge,
    '',
    'Drop a comment with what I should build next (or wire into the Raspberry Pi). Repo + Antigravity install command in the first comment 👇',
    '',
    '#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic'
  ].join('\n');

  const firstComment = [
    `✦ Public Repo (${drop.repoName}): ${repoUrl}`,
    `✦ Install in Antigravity: ${installCmd}`,
    `✦ Master Hub (all 25 days): https://github.com/evanwgrenda/neon-christmas`
  ].join('\n');

  const xThread = [
    clampTweet(
      `✦ Neon Christmas — ${dayNum ? `Day ${dayPad}/25` : 'New Drop'} is lit.\n\nShipped: ${drop.title}.\n\n${drop.tagline}\n\nWhat worked + what broke 🧵👇`
    ),
    clampTweet(
      `1/ Zero-duplication Antigravity packaging:\n\nagy plugin install <url> reads root plugin.json + skills/ + hooks.json. Pointing .agents/skills.json at ./skills means local clones and remote installs load the exact same files with zero drift.`
    ),
    clampTweet(
      `2/ Self-updating Second Brain in Obsidian:\n\nmemory/ IS a public Obsidian vault (warm-amber CSS snippet + gitignored memory/private/).\n\nA SessionStart hook injects distilled MEMORY.md & TASTE.md into every new session automatically.`
    ),
    clampTweet(
      `3/ Honest hard edges:\n\n• ${topEdge.slice(0, 215)}`
    ),
    clampTweet(
      `4/ Clone it or install straight into Antigravity:\n\nRepo: ${repoUrl}\nInstall: ${installCmd}\n\nFollow the 25-day factory hub: https://github.com/evanwgrenda/neon-christmas`
    )
  ];

  const slideItems =
    Array.isArray(drop.highlights) && drop.highlights.length >= 2
      ? drop.highlights.slice(0, 4).map((h, i) => {
          const labels = ['MASTER HUB & PLUGIN', 'OBSIDIAN SECOND BRAIN', 'MISSION CONTROL V1', 'SOCIAL ASSET FACTORY'];
          return { head: drop.slug === 'neon-christmas' ? labels[i] : `HIGHLIGHT 0${i + 1}`, body: h };
        })
      : topShipped.map((s, i) => {
          const idx = s.indexOf(':');
          return {
            head: idx > 0 ? s.slice(0, idx).trim() : `MODULE 0${i + 1}`,
            body: idx > 0 ? s.slice(idx + 1).trim() : s
          };
        });

  const slides = [
    {
      kicker: `NEON CHRISTMAS · ${dayBadge}`,
      title: drop.title,
      subtitle: drop.tagline,
      badge: actBadge,
      layout: 'cover'
    },
    {
      kicker: `02 / WHAT SHIPPED`,
      title: `${slideItems.length} Permanent Factory Organs`,
      items: slideItems,
      layout: 'list'
    },
    {
      kicker: `03 / UNDER THE HOOD`,
      title: drop.slug === 'neon-christmas' ? '1 Hub + Day-Agnostic Drops' : `${drop.repoName} Architecture`,
      code:
        drop.slug === 'neon-christmas'
          ? [
              'neon-christmas/',
              '├── plugin.json           # Native Antigravity manifest',
              '├── hooks.json            # SessionStart Second Brain loader',
              '├── skills/               # neon-genesis · neon-ship · neon-social',
              '├── .agents/skills.json   # Zero-duplication local discovery',
              '├── memory/               # Public Obsidian Vault (private/ ignored)',
              '├── registry/days.json    # Multi-drop days[] + drops[] + banked',
              '└── mission-control/      # Warm-amber 25-node switchboard'
            ].join('\n')
          : [
              `${drop.repoName}/`,
              '├── plugin.json           # Native Antigravity manifest',
              `├── skills/               # Open Agent Skill (${drop.slug})`,
              '├── .agents/skills.json   # Zero-duplication workspace discovery',
              '├── SPEC.md               # Anti-Slop spec & verification gate',
              '└── src/                  # Implementation'
            ].join('\n'),
      caption: 'Zero Git submodules. Standalone repos live in ../drops/neon-<slug> so builds can ship multi-drop or be banked ahead.',
      layout: 'code'
    },
    {
      kicker: `04 / HONEST FIELD NOTES`,
      title: 'What Worked vs. Hard Edges',
      worked: topWorked,
      edge: topEdge,
      layout: 'split'
    },
    {
      kicker: `05 / FORK & RUN IT`,
      title: 'Clone the Factory. Make It Yours.',
      repo: repoUrl.replace('https://', ''),
      command: installCmd,
      nextUp: 'Day 02: Direct LinkedIn, X & Instagram API Shipper (neon-social-shipper)',
      layout: 'cta'
    }
  ];

  const igCaption = [
    `✦ Neon Christmas — ${dayBadge}: ${drop.title}`,
    '',
    drop.tagline,
    '',
    'Swipe through the architecture, what worked, and the real hard edges →',
    '',
    `Open-source repo + Antigravity plugin: ${repoUrl.replace('https://', '')}`,
    '',
    'What should I build next or wire into the Raspberry Pi? Comment below 👇',
    '',
    '#NeonChristmas #Gemini4Neon #GoogleAntigravity #AIBuilding #Obsidian #BuildInPublic'
  ].join('\n');

  return {
    heroTitle: drop.title,
    heroTagline: drop.tagline,
    heroCmd: installCmd,
    dropCount: 1,
    linkedinRaw,
    firstComment,
    xThread,
    slides,
    igCaption
  };
}

function buildMultiDropDailyContent(dayEntry, drops) {
  const dayPad = String(dayEntry.day).padStart(2, '0');
  const count = drops.length;
  const lead = drops.find((d) => d.featured) || drops[0];
  const logs = drops.map((d) => ({ drop: d, md: readDropShipLog(d) }));
  const firstWorked =
    logs.flatMap((l) => extractMarkdownBullets(l.md, 'What Worked'))[0] ||
    `Shipped ${count} standalone Antigravity plugins in one day with zero repo drift.`;
  const firstEdge =
    logs.flatMap((l) => extractMarkdownBullets(l.md, 'Hard\\s*&\\s*Soft\\s*Edges'))[0] ||
    'Shipping multiple drops in a day works cleanly once repos are day-agnostic (neon-<slug>) and rolled into one LinkedIn post.';

  const linkedinRaw = [
    `**✦ Neon Christmas · Day ${dayPad} / 25 — ${count} drops shipped today.**`,
    `${dayEntry.theme} — all open-sourced and plug-and-play.`,
    '',
    `Built ${count} standalone repos today and wired all of them into the Master Hub + Obsidian Second Brain:`,
    '',
    ...drops.map((d) => `✦ **${d.title}** (${d.repoName}) — ${d.tagline}`),
    '',
    '**What worked:**',
    firstWorked,
    '',
    '**Hard edge discovered:**',
    firstEdge,
    '',
    'All repos + Antigravity install commands are in the first comment 👇',
    '',
    '#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic'
  ].join('\n');

  const firstComment = [
    `✦ Day ${dayPad} Drops (${count} public repos):`,
    ...drops.map((d) => `• ${d.title}: ${d.repoUrl || `https://github.com/evanwgrenda/${d.repoName}`}`),
    '',
    `✦ Master Hub: https://github.com/evanwgrenda/neon-christmas`
  ].join('\n');

  const xThread = [
    clampTweet(
      `✦ Neon Christmas — Day ${dayPad}/25 is lit with ${count} drops.\n\n${drops.map((d, i) => `${i + 1}. ${d.title}`).join('\n')}\n\nAll open-sourced as plug-and-play Antigravity plugins. Breakdown 🧵👇`
    ),
    ...drops.slice(0, 3).map((d, i) =>
      clampTweet(`${i + 1}/ ${d.title} (${d.repoName}):\n\n${d.tagline}`)
    ),
    clampTweet(
      `${Math.min(drops.length, 3) + 1}/ Every drop from Day ${dayPad} is indexed in the Master Hub (with 1-command Antigravity install):\n\nhttps://github.com/evanwgrenda/neon-christmas`
    )
  ];

  const slides = [
    {
      kicker: `NEON CHRISTMAS · DAY ${dayPad} / 25 · ×${count} DROPS`,
      title: `${count} Builds Shipped on Day ${dayPad}`,
      subtitle: dayEntry.theme,
      badge: dayEntry.act.toUpperCase(),
      layout: 'cover'
    },
    {
      kicker: `02 / TODAY'S DROPS (${count})`,
      title: `Everything Shipped Dec ${dayPad}`,
      items: drops.slice(0, 4).map((d) => ({
        head: d.repoName.toUpperCase(),
        body: `${d.title} — ${d.tagline}`
      })),
      layout: 'list'
    },
    {
      kicker: `03 / MULTI-DROP TOPOLOGY`,
      title: 'Day-Agnostic Repos, One Hub',
      code: [
        'evanwgrenda/',
        '├── neon-christmas          # Master Hub + Obsidian Second Brain',
        ...drops.slice(0, 5).map((d, idx, arr) => {
          const branch = idx === arr.length - 1 ? '└──' : '├──';
          return `${branch} ${d.repoName.padEnd(23)} # Day ${dayPad} drop`;
        })
      ].join('\n'),
      caption: 'Every drop is a standalone Antigravity plugin installable on its own or tracked from Mission Control.',
      layout: 'code'
    },
    {
      kicker: `04 / HONEST FIELD NOTES`,
      title: 'What Worked vs. Hard Edges',
      worked: firstWorked,
      edge: firstEdge,
      layout: 'split'
    },
    {
      kicker: `05 / FORK & RUN THEM ALL`,
      title: `${count} New Plugins. One Hub.`,
      repo: 'github.com/evanwgrenda/neon-christmas',
      command: lead.installCmd || `agy plugin install https://github.com/evanwgrenda/${lead.repoName}`,
      nextUp: `All ${count} Day ${dayPad} repos live in Mission Control`,
      layout: 'cta'
    }
  ];

  const igCaption = [
    `✦ Neon Christmas — Day ${dayPad} / 25 (${count} drops shipped today!)`,
    '',
    ...drops.map((d) => `✦ ${d.title} (${d.repoName})`),
    '',
    'Swipe through every build + honest field notes →',
    '',
    'All repos & Antigravity plugins: github.com/evanwgrenda/neon-christmas',
    '',
    '#NeonChristmas #Gemini4Neon #GoogleAntigravity #BuildInPublic'
  ].join('\n');

  return {
    heroTitle: `${count} Drops Shipped — Day ${dayPad}`,
    heroTagline: drops.map((d) => d.title).join(' · '),
    heroCmd: `agy plugin install https://github.com/evanwgrenda/neon-christmas`,
    dropCount: count,
    linkedinRaw,
    firstComment,
    xThread,
    slides,
    igCaption
  };
}

function slideBaseStyles(width, height) {
  return `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #070301;
      color: #E8DDD2;
      font-family: 'Plus Jakarta Sans', 'Avenir Next', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .frame {
      position: relative;
      width: ${width}px;
      height: ${height}px;
      padding: ${height > 900 ? '78px 76px 68px' : '56px 68px 50px'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background:
        radial-gradient(circle at 82% 16%, rgba(255, 122, 26, 0.16) 0%, rgba(184, 56, 0, 0.06) 32%, rgba(7, 3, 1, 0) 64%),
        radial-gradient(circle at 14% 88%, rgba(184, 56, 0, 0.13) 0%, rgba(7, 3, 1, 0) 52%),
        #070301;
    }
    .grid-overlay {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 122, 26, 0.045) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 122, 26, 0.045) 1px, transparent 1px);
      background-size: 64px 64px;
      mask-image: radial-gradient(circle at 50% 45%, rgba(0,0,0,0.85), rgba(0,0,0,0.18));
      pointer-events: none;
    }
    .wire-border {
      position: absolute;
      inset: 28px;
      border: 1px solid rgba(255, 122, 26, 0.24);
      border-radius: 22px;
      box-shadow: inset 0 0 28px rgba(255, 122, 26, 0.06);
      pointer-events: none;
    }
    .topbar, .footer {
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: ${height > 900 ? '19px' : '15px'};
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #8C7365;
    }
    .spark {
      color: #FFF3D6;
      text-shadow:
        0 0 8px rgba(255, 122, 26, 0.95),
        0 0 22px rgba(255, 122, 26, 0.65),
        0 0 42px rgba(184, 56, 0, 0.5);
    }
    .kicker { color: #FF7A1A; font-weight: 500; }
    .body-wrap {
      position: relative;
      z-index: 2;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 34px;
      padding: 24px 0;
    }
    h1 {
      font-weight: 300;
      letter-spacing: -0.025em;
      line-height: 1.08;
      color: #FFF3D6;
      text-shadow:
        0 0 7px rgba(255, 122, 26, 0.85),
        0 0 22px rgba(255, 122, 26, 0.5),
        0 0 48px rgba(184, 56, 0, 0.35);
    }
    .subtitle {
      font-size: 31px;
      line-height: 1.48;
      font-weight: 400;
      color: #DDD0C3;
      max-width: 92%;
    }
    .pill {
      align-self: flex-start;
      padding: 12px 22px;
      border-radius: 999px;
      background: rgba(22, 13, 8, 0.9);
      border: 1px solid rgba(255, 122, 26, 0.65);
      box-shadow: inset 0 0 10px rgba(255, 122, 26, 0.2), 0 0 18px rgba(255, 122, 26, 0.25);
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 18px;
      letter-spacing: 0.12em;
      color: #FFF3D6;
    }
    .card {
      background: rgba(22, 13, 8, 0.86);
      border: 1px solid rgba(255, 122, 26, 0.34);
      border-radius: 18px;
      padding: 28px 32px;
      box-shadow: inset 0 0 14px rgba(255, 122, 26, 0.08), 0 0 24px rgba(0, 0, 0, 0.45);
    }
    .card-hot {
      border-color: rgba(255, 122, 26, 0.72);
      box-shadow: inset 0 0 12px rgba(255, 122, 26, 0.2), 0 0 22px rgba(255, 122, 26, 0.22);
    }
    .list { display: flex; flex-direction: column; gap: 22px; }
    .item-head {
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 20px;
      color: #FF7A1A;
      margin-bottom: 10px;
      letter-spacing: 0.03em;
    }
    .item-body {
      font-size: 26px;
      line-height: 1.46;
      color: #EFE5DA;
      font-weight: 400;
    }
    pre.code {
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 20px;
      line-height: 1.72;
      color: #FFF3D6;
      white-space: pre;
      overflow: hidden;
    }
    .code-caption {
      font-size: 25px;
      line-height: 1.5;
      color: #D2C2B3;
      font-weight: 400;
    }
    .split { display: flex; flex-direction: column; gap: 26px; }
    .split-label {
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 18px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    .worked-label { color: #FF9A44; }
    .edge-label { color: #FFF3D6; }
    .mono-box {
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 19px;
      line-height: 1.5;
      color: #FFF3D6;
      overflow-wrap: anywhere;
    }
    .dots { display: flex; gap: 12px; align-items: center; }
    .dot { font-size: 20px; color: #5C493E; }
    .dot.active {
      color: #FFF3D6;
      text-shadow: 0 0 8px rgba(255, 122, 26, 0.95), 0 0 18px rgba(255, 122, 26, 0.6);
    }
  `;
}

function renderSlideHtml(slide, index, total, dateStamp) {
  const dots = Array.from({ length: total }, (_, i) =>
    `<span class="dot ${i === index ? 'active' : ''}">${i === index ? '✦' : '✧'}</span>`
  ).join('');

  let inner = '';
  if (slide.layout === 'cover') {
    inner = `
      <div class="pill"><span class="spark">✦</span>&nbsp; ${escapeHtml(slide.badge)}</div>
      <div style="font-size: 112px; line-height: 1; margin: 4px 0 -8px;" class="spark">✦</div>
      <h1 style="font-size: 74px;">${escapeHtml(slide.title)}</h1>
      <p class="subtitle">${escapeHtml(slide.subtitle)}</p>
    `;
  } else if (slide.layout === 'list') {
    inner = `
      <h1 style="font-size: 62px;">${escapeHtml(slide.title)}</h1>
      <div class="list">
        ${slide.items
          .map(
            (it) => `
          <div class="card">
            <div class="item-head">✦ ${escapeHtml(it.head)}</div>
            <div class="item-body">${escapeHtml(it.body)}</div>
          </div>`
          )
          .join('')}
      </div>
    `;
  } else if (slide.layout === 'code') {
    inner = `
      <h1 style="font-size: 62px;">${escapeHtml(slide.title)}</h1>
      <div class="card card-hot">
        <pre class="code">${escapeHtml(slide.code)}</pre>
      </div>
      <p class="code-caption">${escapeHtml(slide.caption)}</p>
    `;
  } else if (slide.layout === 'split') {
    inner = `
      <h1 style="font-size: 60px;">${escapeHtml(slide.title)}</h1>
      <div class="split">
        <div class="card card-hot">
          <div class="split-label worked-label">✦ What Worked Cleanly</div>
          <div class="item-body">${escapeHtml(slide.worked)}</div>
        </div>
        <div class="card">
          <div class="split-label edge-label">✧ Hard Edge Discovered</div>
          <div class="item-body">${escapeHtml(slide.edge)}</div>
        </div>
      </div>
    `;
  } else {
    inner = `
      <div style="font-size: 82px; line-height: 1;" class="spark">✦</div>
      <h1 style="font-size: 66px;">${escapeHtml(slide.title)}</h1>
      <div class="card card-hot">
        <div class="item-head">PUBLIC REPOSITORY</div>
        <div class="mono-box">${escapeHtml(slide.repo)}</div>
      </div>
      <div class="card">
        <div class="item-head">INSTALL IN ANTIGRAVITY</div>
        <div class="mono-box">$ ${escapeHtml(slide.command)}</div>
      </div>
      <p class="code-caption" style="color: #FF7A1A;">NEXT UP → ${escapeHtml(slide.nextUp)}</p>
    `;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><style>${slideBaseStyles(1080, 1350)}</style></head>
<body>
  <div class="frame">
    <div class="grid-overlay"></div>
    <div class="wire-border"></div>
    <div class="topbar">
      <span class="kicker"><span class="spark">✦</span> ${escapeHtml(slide.kicker)}</span>
      <span>${escapeHtml(dateStamp)}</span>
    </div>
    <div class="body-wrap">${inner}</div>
    <div class="footer">
      <span>EVAN GRENDA · @EVANWGRENDA</span>
      <div class="dots">${dots}</div>
    </div>
  </div>
</body>
</html>`;
}

function renderHeroHtml({ kicker, title, tagline, cmd, registry, footerRight }) {
  const nodes = registry.days
    .map((d) => {
      const isLit = d.status === 'shipped';
      const n = String(d.day).padStart(2, '0');
      const mult = d.dropIds.length > 1 && isLit ? `×${d.dropIds.length}` : n;
      return `<div class="mini-node ${isLit ? 'lit' : ''}">${isLit ? '✦' : '✧'}<span>${mult}</span></div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  ${slideBaseStyles(1200, 628)}
  .hero-main {
    position: relative;
    z-index: 2;
    flex: 1;
    display: grid;
    grid-template-columns: 1.38fr 1fr;
    gap: 44px;
    align-items: center;
  }
  .hero-left { display: flex; flex-direction: column; gap: 20px; }
  .hero-title { font-size: 46px; line-height: 1.08; }
  .hero-sub { font-size: 20px; line-height: 1.48; color: #DDD0C3; font-weight: 400; }
  .hero-cmd {
    font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
    font-size: 14px;
    color: #FFF3D6;
    background: rgba(22, 13, 8, 0.9);
    border: 1px solid rgba(255, 122, 26, 0.55);
    border-radius: 12px;
    padding: 13px 16px;
    box-shadow: inset 0 0 10px rgba(255, 122, 26, 0.16), 0 0 18px rgba(255, 122, 26, 0.16);
  }
  .mini-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 10px;
    padding: 18px;
    background: rgba(22, 13, 8, 0.78);
    border: 1px solid rgba(255, 122, 26, 0.28);
    border-radius: 18px;
  }
  .mini-node {
    aspect-ratio: 1;
    border-radius: 10px;
    border: 1px solid rgba(140, 115, 101, 0.22);
    background: rgba(7, 3, 1, 0.85);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 17px;
    color: #6B564A;
    font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
  }
  .mini-node span { font-size: 10px; opacity: 0.75; }
  .mini-node.lit {
    color: #FFF3D6;
    border-color: rgba(255, 122, 26, 0.85);
    background: rgba(255, 122, 26, 0.14);
    box-shadow: inset 0 0 10px rgba(255, 122, 26, 0.3), 0 0 18px rgba(255, 122, 26, 0.45);
    text-shadow: 0 0 8px rgba(255, 122, 26, 0.95);
  }
</style>
</head>
<body>
  <div class="frame">
    <div class="grid-overlay"></div>
    <div class="wire-border"></div>
    <div class="topbar">
      <span class="kicker"><span class="spark">✦</span> ${escapeHtml(kicker)}</span>
      <span>ANTIGRAVITY + GEMINI 4 NEON</span>
    </div>
    <div class="hero-main">
      <div class="hero-left">
        <h1 class="hero-title">${escapeHtml(title)}</h1>
        <p class="hero-sub">${escapeHtml(tagline)}</p>
        <div class="hero-cmd">$ ${escapeHtml(cmd)}</div>
      </div>
      <div class="mini-grid">${nodes}</div>
    </div>
    <div class="footer">
      <span>GITHUB.COM/EVANWGRENDA/NEON-CHRISTMAS</span>
      <span>${escapeHtml(footerRight)}</span>
    </div>
  </div>
</body>
</html>`;
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'google-chrome',
    'chromium',
    'chromium-browser'
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin.startsWith('/')) {
      if (fs.existsSync(bin)) return bin;
    } else {
      const check = spawnSync('which', [bin], { encoding: 'utf8' });
      if (check.status === 0 && check.stdout.trim()) return check.stdout.trim();
    }
  }
  return null;
}

function screenshotHtml(chromeBin, htmlContent, outPngPath, width, height, tmpRoot) {
  const stem = path.basename(outPngPath, '.png');
  const htmlPath = path.join(tmpRoot, `${stem}.html`);
  const profileDir = path.join(tmpRoot, `chrome-profile-${stem}`);
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(htmlPath, htmlContent, 'utf8');

  return new Promise((resolve, reject) => {
    const child = spawn(
      chromeBin,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--disable-crash-reporter',
        '--disable-extensions',
        '--disable-background-networking',
        '--use-mock-keychain',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--user-data-dir=${profileDir}`,
        `--window-size=${width},${height}`,
        `--screenshot=${outPngPath}`,
        `file://${htmlPath}`
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let errOut = '';
    child.stderr.on('data', (chunk) => {
      errOut += chunk.toString();
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Chrome render timed out for ${stem}`));
    }, 25000);

    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code !== 0 || !fs.existsSync(outPngPath)) {
        reject(new Error(`Chrome render failed for ${stem} (exit ${code}): ${errOut.slice(-300)}`));
      } else {
        resolve(outPngPath);
      }
    });
  });
}

function pngToJpeg(pngPath, jpgPath) {
  const hasSips = spawnSync('which', ['sips'], { encoding: 'utf8' }).status === 0;
  if (!hasSips) return false;
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', pngPath, '--out', jpgPath], {
    stdio: 'ignore'
  });
  return fs.existsSync(jpgPath);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const registry = JSON.parse(fs.readFileSync(path.join(HUB_ROOT, 'registry', 'days.json'), 'utf8'));

  const isDropMode = Boolean(args.drop);
  const mode = isDropMode ? 'drop' : 'daily';

  let outDir;
  let content;
  let label;
  let dateStamp;
  let heroKicker;
  let metaScope;

  const litDays = registry.days.filter((d) => d.status === 'shipped').length;
  const shippedDropsTotal = registry.drops.filter((d) => d.status === 'shipped').length;

  const SOCIAL_ROOT = process.env.NEON_SOCIAL_DIR
    ? path.resolve(process.env.NEON_SOCIAL_DIR)
    : path.resolve(HUB_ROOT, '..', 'social');
  const todayIso = new Date().toISOString().slice(0, 10);

  if (isDropMode) {
    const slug = String(args.drop).trim().toLowerCase();
    const drop = registry.drops.find((d) => d.slug === slug || d.id === slug);
    if (!drop) {
      console.error(`Drop "${slug}" not found in registry/days.json`);
      process.exit(1);
    }
    const dayEntry = drop.day ? registry.days.find((d) => d.day === drop.day) : null;
    const shipLogMd = readDropShipLog(drop);
    const folderDate = drop.shippedAt || dayEntry?.date || todayIso;
    outDir = path.join(SOCIAL_ROOT, `${folderDate}_${drop.slug}`);
    content = buildSingleDropContent(drop, dayEntry, shipLogMd, 'drop');
    label = `Drop · ${drop.repoName}`;
    dateStamp = drop.day ? `DEC ${String(drop.day).padStart(2, '0')} · 2026` : 'BANKED · 2026';
    heroKicker = `NEON CHRISTMAS · DROP: ${drop.repoName.toUpperCase()}`;
    metaScope = { mode: 'drop', slug: drop.slug, day: drop.day || null, label };
  } else {
    const dayNum = Number(args.day || 1);
    const dayEntry = registry.days.find((d) => d.day === dayNum);
    if (!dayEntry) {
      console.error('Usage: node ./scripts/render-social.mjs (--day <1-25> | --drop <slug>) [--source path] [--skip-images]');
      process.exit(1);
    }
    const dayPad = String(dayNum).padStart(2, '0');
    const assigned = registry.drops.filter((d) => d.day === dayNum);
    const shipped = assigned.filter((d) => d.status === 'shipped');
    const activeDrops = shipped.length ? shipped : assigned;

    if (!activeDrops.length) {
      console.error(`No drops assigned to Day ${dayPad} yet.`);
      process.exit(1);
    }

    const folderDate = dayEntry.date || todayIso;
    outDir = path.join(SOCIAL_ROOT, `${folderDate}_day-${dayPad}`);
    dateStamp = `DEC ${dayPad} · 2026`;
    if (activeDrops.length === 1) {
      const only = activeDrops[0];
      content = buildSingleDropContent(only, dayEntry, readDropShipLog(only), 'daily');
      label = `Day ${dayPad} · Daily Rollup`;
      heroKicker = `NEON CHRISTMAS · DAY ${dayPad} / 25`;
    } else {
      content = buildMultiDropDailyContent(dayEntry, activeDrops);
      label = `Day ${dayPad} · Daily Rollup (${activeDrops.length} drops)`;
      heroKicker = `NEON CHRISTMAS · DAY ${dayPad} / 25 · ×${activeDrops.length} DROPS`;
    }
    metaScope = {
      mode: 'daily',
      day: dayNum,
      dropCount: activeDrops.length,
      dropSlugs: activeDrops.map((d) => d.slug),
      label
    };
  }

  const igDir = path.join(outDir, 'instagram');
  fs.mkdirSync(igDir, { recursive: true });

  const sourcePath = args.source ? path.resolve(process.cwd(), args.source) : path.join(outDir, 'source.json');
  if (fs.existsSync(sourcePath)) {
    const override = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    content = { ...content, ...override };
  }

  const linkedinFormatted = formatForLinkedIn(content.linkedinRaw);
  const foldCheck = measureLinkedInFold(linkedinFormatted);
  fs.writeFileSync(path.join(outDir, 'linkedin.txt'), linkedinFormatted + '\n', 'utf8');
  fs.writeFileSync(path.join(outDir, 'linkedin-first-comment.txt'), content.firstComment + '\n', 'utf8');

  const xThreadMeta = content.xThread.map((text, idx) => ({
    index: idx + 1,
    chars: text.length,
    withinLimit: text.length <= 280,
    hasUrl: /https?:\/\//.test(text),
    text
  }));
  fs.writeFileSync(path.join(outDir, 'x-thread.json'), JSON.stringify(xThreadMeta, null, 2) + '\n', 'utf8');
  fs.writeFileSync(
    path.join(outDir, 'x-thread.txt'),
    xThreadMeta.map((t) => `[${t.index}/${xThreadMeta.length}] (${t.chars}/280)\n${t.text}`).join('\n\n---\n\n') + '\n',
    'utf8'
  );

  fs.writeFileSync(path.join(igDir, 'caption.txt'), content.igCaption + '\n', 'utf8');

  const renderedFiles = [];
  let renderEngine = 'skipped';

  if (!args['skip-images']) {
    const chromeBin = findChromeBinary();
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), `neon-social-${mode}-`));
    try {
      if (chromeBin) {
        renderEngine = path.basename(chromeBin);
        const tasks = [
          ...content.slides.map((slide, i) => async () => {
            const slidePad = String(i + 1).padStart(2, '0');
            const html = renderSlideHtml(slide, i, content.slides.length, dateStamp);
            const pngPath = path.join(tmpRoot, `slide-${slidePad}.png`);
            await screenshotHtml(chromeBin, html, pngPath, 1080, 1350, tmpRoot);

            const jpgPath = path.join(igDir, `slide-${slidePad}.jpg`);
            if (pngToJpeg(pngPath, jpgPath)) return `instagram/slide-${slidePad}.jpg`;
            const fallbackPng = path.join(igDir, `slide-${slidePad}.png`);
            fs.copyFileSync(pngPath, fallbackPng);
            return `instagram/slide-${slidePad}.png`;
          }),
          async () => {
            const heroPng = path.join(outDir, 'hero-1200x628.png');
            await screenshotHtml(
              chromeBin,
              renderHeroHtml({
                kicker: heroKicker,
                title: content.heroTitle,
                tagline: content.heroTagline,
                cmd: content.heroCmd,
                registry,
                footerRight: `${String(litDays).padStart(2, '0')} / 25 DAYS · ${shippedDropsTotal} DROPS`
              }),
              heroPng,
              1200,
              628,
              tmpRoot
            );
            return 'hero-1200x628.png';
          }
        ];

        for (let i = 0; i < tasks.length; i += 2) {
          const batch = tasks.slice(i, i + 2).map((fn) => fn());
          renderedFiles.push(...(await Promise.all(batch)));
        }
      } else {
        renderEngine = 'none (Chrome/Chromium not found)';
      }
    } finally {
      try {
        fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
      } catch {
        // Ignore transient Chrome helper lock in OS temp dir
      }
    }
  }

  const meta = {
    ...metaScope,
    generatedAt: new Date().toISOString(),
    approvalStatus: 'pending_approval',
    linkedin: { totalChars: linkedinFormatted.length, ...foldCheck },
    x: {
      tweetCount: xThreadMeta.length,
      allWithinLimit: xThreadMeta.every((t) => t.withinLimit),
      tweet1CleanOfUrls: !xThreadMeta[0]?.hasUrl
    },
    instagram: {
      slideCount: content.slides.length,
      dimensions: '1080x1350',
      renderEngine,
      files: renderedFiles
    }
  };

  fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

  console.log(`\n✦ Social Pack Generated [${label}] -> ${path.relative(HUB_ROOT, outDir)}`);
  console.log(`  LinkedIn Fold Check: ${foldCheck.passesFold ? '✓ PASS' : '! OVER'} (${foldCheck.hookChars}/${foldCheck.limit} chars above "...more")`);
  console.log(`  X Thread:            ${xThreadMeta.length} tweets | all <=280: ${meta.x.allWithinLimit ? '✓' : '✗'} | Tweet 1 URL-free: ${meta.x.tweet1CleanOfUrls ? '✓' : '!'}`);
  console.log(`  Visuals (${renderEngine}): ${renderedFiles.length} file(s) rendered\n`);
}

main();
