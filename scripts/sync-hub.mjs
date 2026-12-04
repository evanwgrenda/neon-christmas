#!/usr/bin/env node
/**
 * Neon Christmas Hub Sync Engine (Multi-Drop + Banked Queue Edition)
 * 1. Derives each Day's dropIds & status deterministically from registry.drops[].
 * 2. Regenerates the 25-day switchboard table in README.md (including multi-drop days & banked count).
 * 3. Exports public Obsidian Second Brain notes (excluding memory/private/ and .obsidian/),
 *    signals, registry metadata, and ALL social packs (both daily rollups day-XX-social
 *    and per-drop spotlights drop-<slug>-social) into mission-control/data/hub-data.js.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n*/);
  if (!match) return { meta: {}, body: raw.trim() };

  const meta = {};
  let currentListKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const listItem = line.match(/^\s*-\s+(.+)$/);
    if (listItem && currentListKey) {
      meta[currentListKey].push(listItem[1].trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      const val = kv[2].trim();
      if (!val) {
        meta[key] = [];
        currentListKey = key;
      } else {
        meta[key] = val.replace(/^["']|["']$/g, '');
        currentListKey = null;
      }
    }
  }
  return { meta, body: raw.slice(match[0].length).trim() };
}

function extractWikilinks(text) {
  const links = new Set();
  for (const m of text.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]+)?\]\]/g)) {
    links.add(m[1].trim());
  }
  return [...links];
}

function collectPublicVaultNotes(baseDir, relPrefix = '') {
  const notes = [];
  if (!fs.existsSync(baseDir)) return notes;

  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.')) continue;
    if (relPrefix === '' && entry.name === 'private') continue;

    const fullPath = path.join(baseDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (entry.name.endsWith('-social')) continue;
      notes.push(...collectPublicVaultNotes(fullPath, relPath));
    } else if (entry.name.endsWith('.md')) {
      const raw = fs.readFileSync(fullPath, 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      const id = relPath.replace(/\.md$/, '');
      const headingMatch = body.match(/^#\s+(.+)$/m);
      const title = meta.title || (headingMatch ? headingMatch[1].replace(/^✦\s*/, '') : id);
      const folder = relPrefix || 'root';

      notes.push({
        id,
        path: `memory/${relPath}`,
        folder,
        title,
        meta,
        wikilinks: extractWikilinks(body),
        lines: raw.split(/\r?\n/).length,
        words: body.split(/\s+/).filter(Boolean).length,
        body
      });
    }
  }
  return notes;
}

function collectSocialPacks() {
  const packs = {};
  const shipLogsDir = path.join(HUB_ROOT, 'memory', 'ship-logs');
  const mcSocialAssets = path.join(HUB_ROOT, 'mission-control', 'assets', 'social');

  if (!fs.existsSync(shipLogsDir)) return packs;

  for (const entry of fs.readdirSync(shipLogsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;

    const dayMatch = entry.name.match(/^day-(\d{2})-social$/);
    const dropMatch = entry.name.match(/^drop-([a-z0-9-]+)-social$/);
    if (!dayMatch && !dropMatch) continue;

    const mode = dayMatch ? 'daily' : 'drop';
    const packKey = dayMatch ? `day-${dayMatch[1]}` : `drop-${dropMatch[1]}`;
    const srcDir = path.join(shipLogsDir, entry.name);
    const destAssetsDir = path.join(mcSocialAssets, packKey);
    fs.mkdirSync(destAssetsDir, { recursive: true });

    const readIf = (rel) => {
      const p = path.join(srcDir, rel);
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    };

    let meta = {};
    const metaRaw = readIf('meta.json');
    if (metaRaw) {
      try {
        meta = JSON.parse(metaRaw);
      } catch {
        meta = {};
      }
    }

    let xThread = [];
    const xRaw = readIf('x-thread.json');
    if (xRaw) {
      try {
        xThread = JSON.parse(xRaw);
      } catch {
        xThread = [];
      }
    }

    const slides = [];
    const igDir = path.join(srcDir, 'instagram');
    if (fs.existsSync(igDir)) {
      const slideFiles = fs
        .readdirSync(igDir)
        .filter((f) => /^slide-\d{2}\.(jpg|jpeg|png|svg)$/i.test(f))
        .sort();
      for (const file of slideFiles) {
        fs.copyFileSync(path.join(igDir, file), path.join(destAssetsDir, file));
        slides.push(`assets/social/${packKey}/${file}`);
      }
    }

    let heroImage = '';
    for (const heroName of ['hero-1200x628.png', 'hero-1200x628.jpg', 'hero-1200x628.svg']) {
      const heroPath = path.join(srcDir, heroName);
      if (fs.existsSync(heroPath)) {
        fs.copyFileSync(heroPath, path.join(destAssetsDir, heroName));
        heroImage = `assets/social/${packKey}/${heroName}`;
        break;
      }
    }

    packs[packKey] = {
      key: packKey,
      mode,
      day: dayMatch ? Number(dayMatch[1]) : meta.day || null,
      slug: dropMatch ? dropMatch[1] : meta.slug || null,
      label:
        meta.label ||
        (dayMatch ? `Day ${dayMatch[1]} · Daily Rollup` : `Drop · ${dropMatch[1]}`),
      meta,
      linkedin: readIf('linkedin.txt'),
      linkedinFirstComment: readIf('linkedin-first-comment.txt'),
      xThread,
      instagramCaption: readIf('instagram/caption.txt'),
      slides,
      heroImage
    };
  }
  return packs;
}

function normalizeRegistry(registry) {
  for (const d of registry.days) {
    const assigned = registry.drops.filter((drop) => drop.day === d.day);
    d.dropIds = assigned.map((drop) => drop.id);
    if (assigned.some((drop) => drop.status === 'shipped')) d.status = 'shipped';
    else if (assigned.some((drop) => drop.status === 'building')) d.status = 'building';
    else d.status = 'unlit';
  }
  return registry;
}

function buildSwitchboardMarkdown(registry) {
  const dropById = new Map(registry.drops.map((d) => [d.id, d]));

  const rows = [
    '| Day | Status | Drops | Links |',
    '| :---: | :---: | :--- | :--- |'
  ];

  const openDays = [];
  for (const d of registry.days) {
    const dayStr = String(d.day).padStart(2, '0');
    const assigned = d.dropIds.map((id) => dropById.get(id)).filter(Boolean);
    const shipped = assigned.filter((x) => x.status === 'shipped');

    if (assigned.length === 0 && d.status === 'unlit') {
      openDays.push(d.day);
      continue;
    }

    let badge = '`✧ OPEN`';
    if (shipped.length > 1) badge = `\`✦ LIVE ×${shipped.length}\``;
    else if (shipped.length === 1) badge = '`✦ LIVE`';
    else if (d.status === 'building') badge = '`◐ BUILDING`';

    const titleCell =
      shipped.length > 0
        ? shipped.map((x) => `**${x.title}**`).join(' + ')
        : assigned.map((x) => (x.status === 'building' ? `*${x.title}*` : x.title)).join(' + ');

    const repoLinks = assigned
      .map((x) => {
        if (x.status === 'shipped') {
          const parts = [];
          if (x.repoUrl) parts.push(`[${x.repoName}](${x.repoUrl})`);
          if (x.liveUrl) parts.push(`[Live](${x.liveUrl})`);
          if (x.shipLog) parts.push(`[Log](./${x.shipLog})`);
          return parts.join(' · ');
        }
        if (x.status === 'building' && x.repoName) return `\`${x.repoName}\` *(in progress)*`;
        return '';
      })
      .filter(Boolean);

    rows.push(`| ${dayStr} | ${badge} | ${titleCell} | ${repoLinks.length ? repoLinks.join('<br />') : '—'} |`);
  }

  if (openDays.length > 0) {
    const first = String(openDays[0]).padStart(2, '0');
    const last = String(openDays[openDays.length - 1]).padStart(2, '0');
    rows.push(`| ${first}–${last} | \`✧ OPEN\` | *${openDays.length} open sprint slots* | — |`);
  }

  const litDays = registry.days.filter((d) => d.status === 'shipped').length;
  const shippedDrops = registry.drops.filter((d) => d.status === 'shipped').length;
  const buildingDrops = registry.drops.filter((d) => d.status === 'building').length;
  const backlogItems = registry.backlog || [];

  let out = `**Progress:** \`${litDays} / 25\` days lit (${Math.round((litDays / 25) * 100)}%) · \`${shippedDrops}\` shipped${buildingDrops ? ` · \`${buildingDrops}\` building` : ''}\n\n${rows.join('\n')}`;

  if (backlogItems.length > 0) {
    out += `\n\n### ✧ Up Next (${backlogItems.length})\n\n`;
    out += backlogItems.map((b) => `- **${b.title}** — ${b.note || ''}`).join('\n');
  }

  return out;
}

function syncReadme(registry) {
  const readmePath = path.join(HUB_ROOT, 'README.md');
  if (!fs.existsSync(readmePath)) return;
  const content = fs.readFileSync(readmePath, 'utf8');
  const startMarker = '<!-- NEON_SWITCHBOARD_START -->';
  const endMarker = '<!-- NEON_SWITCHBOARD_END -->';

  if (!content.includes(startMarker) || !content.includes(endMarker)) return;

  const table = buildSwitchboardMarkdown(registry);
  const updated = content.replace(
    new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`),
    `${startMarker}\n${table}\n${endMarker}`
  );
  fs.writeFileSync(readmePath, updated, 'utf8');
}

function main() {
  const registryPath = path.join(HUB_ROOT, 'registry', 'days.json');
  const registry = normalizeRegistry(JSON.parse(fs.readFileSync(registryPath, 'utf8')));
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');

  syncReadme(registry);

  const vaultNotes = collectPublicVaultNotes(path.join(HUB_ROOT, 'memory'));
  const signalNotes = [];
  const signalsDir = path.join(HUB_ROOT, 'signals');
  if (fs.existsSync(signalsDir)) {
    for (const file of fs.readdirSync(signalsDir).filter((f) => f.endsWith('.md')).sort()) {
      const raw = fs.readFileSync(path.join(signalsDir, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      signalNotes.push({
        id: `signals/${file.replace(/\.md$/, '')}`,
        path: `signals/${file}`,
        folder: 'signals',
        title: meta.title || file.replace(/\.md$/, ''),
        meta,
        wikilinks: extractWikilinks(body),
        lines: raw.split(/\r?\n/).length,
        words: body.split(/\s+/).filter(Boolean).length,
        body
      });
    }
  }

  const socialPacks = collectSocialPacks();
  const litDaysCount = registry.days.filter((d) => d.status === 'shipped').length;
  const shippedDropsCount = registry.drops.filter((d) => d.status === 'shipped').length;
  const buildingDropsCount = registry.drops.filter((d) => d.status === 'building').length;
  const bankedDropsCount = registry.drops.filter((d) => d.status === 'banked').length;

  const bundle = {
    generatedAt: new Date().toISOString(),
    stats: {
      litDaysCount,
      totalDays: registry.days.length,
      percent: Math.round((litDaysCount / registry.days.length) * 100),
      shippedDropsCount,
      buildingDropsCount,
      bankedDropsCount,
      vaultNotesCount: vaultNotes.length,
      memoryLines: vaultNotes.find((n) => n.id === 'MEMORY')?.lines || 0,
      socialPacksCount: Object.keys(socialPacks).length
    },
    registry,
    vault: [...vaultNotes, ...signalNotes],
    socialPacks
  };

  const dataDir = path.join(HUB_ROOT, 'mission-control', 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'hub-data.json'), JSON.stringify(bundle, null, 2) + '\n', 'utf8');
  fs.writeFileSync(
    path.join(dataDir, 'hub-data.js'),
    `window.NEON_HUB_DATA = ${JSON.stringify(bundle)};\n`,
    'utf8'
  );

  console.log(
    `✦ Hub synced: ${litDaysCount}/25 days lit | ${shippedDropsCount} drop(s) shipped | ${bankedDropsCount} banked | ${vaultNotes.length} Obsidian notes | ${Object.keys(socialPacks).length} social pack(s)`
  );
}

main();
