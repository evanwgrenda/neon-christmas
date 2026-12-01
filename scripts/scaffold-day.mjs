#!/usr/bin/env node
/**
 * Neon Christmas Drop Scaffolder (Day-Agnostic, Multi-Drop + Banked Support)
 * Stamps out a standalone Antigravity plugin repo in ../drops/neon-<slug>/
 * from templates/daily-repo/, initializes git, and registers it in registry/days.json
 * either attached to a specific day (--day 1..25) or queued in the banked buffer (--bank).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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

function replaceVars(text, vars) {
  return text.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => (vars[key] !== undefined ? vars[key] : `{{${key}}}`));
}

function copyTemplateDir(srcDir, destDir, vars) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destName = entry.name.replace(/__SLUG__/g, vars.SLUG);
    const destPath = path.join(destDir, destName);
    if (entry.isDirectory()) {
      copyTemplateDir(srcPath, destPath, vars);
    } else {
      const raw = fs.readFileSync(srcPath, 'utf8');
      fs.writeFileSync(destPath, replaceVars(raw, vars), 'utf8');
    }
  }
}

function toRepoName(slug) {
  return slug.startsWith('neon-') || slug.startsWith('create-neon-') ? slug : `neon-${slug}`;
}

function toSkillName(slug) {
  return slug.startsWith('neon-') ? slug : `neon-${slug}`;
}

const args = parseArgs(process.argv.slice(2));
const slug = String(args.slug || '').trim().toLowerCase();
const isBanked = Boolean(args.bank);
const dayNum = args.day !== undefined ? Number(args.day) : null;

if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error(
    'Usage: node ./scripts/scaffold-day.mjs --slug <kebab-slug> (--day <1-25> | --bank) --title "<Title>" --tagline "<Tagline>" [--category factory-organ]'
  );
  process.exit(1);
}

if (!isBanked && (!dayNum || dayNum < 1 || dayNum > 25 || !Number.isInteger(dayNum))) {
  console.error('Specify either --day <1-25> (supports multiple drops on the same day) or --bank (add to banked buffer).');
  process.exit(1);
}

const registryPath = path.join(HUB_ROOT, 'registry', 'days.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const existingDrop = registry.drops.find((d) => d.slug === slug || d.id === slug);
const dayEntry = dayNum ? registry.days.find((d) => d.day === dayNum) : null;

const owner = registry.owner || 'evanwgrenda';
const repoName = args['repo-name'] || existingDrop?.repoName || toRepoName(slug);
const skillName = toSkillName(slug);
const repoUrl = `https://github.com/${owner}/${repoName}`;
const installCmd = `agy plugin install ${repoUrl}`;
const title = args.title || existingDrop?.title || `Neon ${slug}`;
const tagline = args.tagline || existingDrop?.tagline || 'Neon Christmas autonomous build.';
const category = args.category || existingDrop?.category || 'factory-organ';
const dayLabel = dayNum ? `Day ${String(dayNum).padStart(2, '0')}` : 'Banked Buffer';
const date = dayEntry?.date || new Date().toISOString().slice(0, 10);

const targetBase = path.resolve(HUB_ROOT, args['target-root'] || '../drops');
const targetDir = path.join(targetBase, repoName);

if (fs.existsSync(targetDir) && !args.force) {
  console.error(`Target directory already exists: ${targetDir} (pass --force to overwrite)`);
  process.exit(1);
}

const vars = {
  DAY_LABEL: dayLabel,
  DAY: dayNum ? String(dayNum).padStart(2, '0') : 'BANK',
  DATE: date,
  SLUG: slug,
  SKILL_NAME: skillName,
  REPO_NAME: repoName,
  REPO_URL: repoUrl,
  INSTALL_CMD: installCmd,
  TITLE: title,
  TAGLINE: tagline,
  CATEGORY: category,
  OWNER: owner,
  HUB_URL: registry.hubRepo || `https://github.com/${owner}/neon-christmas`
};

copyTemplateDir(path.join(HUB_ROOT, 'templates', 'daily-repo'), targetDir, vars);

fs.mkdirSync(path.join(targetDir, 'assets'), { recursive: true });
fs.copyFileSync(path.join(HUB_ROOT, 'assets', 'logo.svg'), path.join(targetDir, 'assets', 'logo.svg'));

if (!fs.existsSync(path.join(targetDir, '.git'))) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: targetDir, stdio: 'ignore' });
}

const dropRecord = existingDrop || {
  id: slug,
  slug,
  day: isBanked ? null : dayNum,
  featured: false,
  status: 'building',
  category,
  title,
  tagline,
  repoName,
  repoUrl,
  installCmd,
  shipLog: '',
  shippedAt: '',
  highlights: [],
  posts: { linkedin: '', x: '', instagram: '' }
};

dropRecord.day = isBanked ? null : dayNum;
dropRecord.status = 'building';
dropRecord.category = category;
dropRecord.title = title;
dropRecord.tagline = tagline;
dropRecord.repoName = repoName;
dropRecord.repoUrl = repoUrl;
dropRecord.installCmd = installCmd;

if (!existingDrop) {
  registry.drops.push(dropRecord);
}

// Recompute day dropIds cleanly
for (const d of registry.days) {
  const assigned = registry.drops.filter((drop) => drop.day === d.day);
  d.dropIds = assigned.map((drop) => drop.id);
  if (assigned.some((drop) => drop.status === 'shipped')) d.status = 'shipped';
  else if (assigned.some((drop) => drop.status === 'building')) d.status = 'building';
  else d.status = 'unlit';
}

registry.updatedAt = new Date().toISOString();
fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');

const ideaPath = path.join(HUB_ROOT, 'memory', 'ideas', `${slug}.md`);
if (fs.existsSync(ideaPath)) {
  const ideaContent = fs.readFileSync(ideaPath, 'utf8');
  const updated = ideaContent.replace(/^status:\s*\S+/m, 'status: building');
  fs.writeFileSync(ideaPath, updated, 'utf8');
}

console.log(`\n✦ Scaffolded Drop (${dayLabel}): ${targetDir}`);
console.log(`  Repo URL:    ${repoUrl}`);
console.log(`  Install Cmd: ${installCmd}`);
console.log(`  Status:      building (${isBanked ? 'queued for banked buffer' : `attached to Day ${String(dayNum).padStart(2, '0')}`})`);
console.log(`\nNext steps:`);
console.log(`  1. node ./scripts/validate-plugin.mjs "${targetDir}"`);
console.log(`  2. Build inside ${targetDir}`);
console.log(`  3. Run neon-ship (or npm run assign -- --slug ${slug} --bank / --day <N> --ship)\n`);
