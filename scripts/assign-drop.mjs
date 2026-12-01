#!/usr/bin/env node
/**
 * Neon Christmas Drop Assignment & Banked Queue Manager
 * Attach any drop to a day (supports multiple drops per day), move a drop into the
 * banked buffer (--bank), promote a banked drop onto a calendar day, or mark it shipped.
 *
 * Examples:
 *   npm run assign -- --slug pi-buzzer --bank
 *   npm run assign -- --slug pi-buzzer --day 4 --ship
 *   npm run assign -- --slug social-shipper --day 2 --featured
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

const args = parseArgs(process.argv.slice(2));
const slug = String(args.slug || '').trim().toLowerCase();

if (!slug) {
  console.error('Usage: npm run assign -- --slug <slug> (--day <1-25> | --bank) [--ship] [--building] [--featured]');
  process.exit(1);
}

const registryPath = path.join(HUB_ROOT, 'registry', 'days.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const drop = registry.drops.find((d) => d.slug === slug || d.id === slug);

if (!drop) {
  console.error(`Drop "${slug}" not found in registry/days.json. Scaffold it first with npm run scaffold.`);
  process.exit(1);
}

if (args.bank) {
  drop.day = null;
  drop.status = 'banked';
} else if (args.day !== undefined) {
  const dayNum = Number(args.day);
  if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 25) {
    console.error('Invalid --day value. Use an integer between 1 and 25.');
    process.exit(1);
  }
  drop.day = dayNum;
  if (args.ship) {
    drop.status = 'shipped';
    drop.shippedAt = drop.shippedAt || new Date().toISOString().slice(0, 10);
  } else if (args.building) {
    drop.status = 'building';
  }
} else if (args.ship) {
  if (!drop.day) {
    console.error('Cannot mark a banked drop as shipped without assigning a --day <1-25>.');
    process.exit(1);
  }
  drop.status = 'shipped';
  drop.shippedAt = drop.shippedAt || new Date().toISOString().slice(0, 10);
}

if (args.featured && drop.day) {
  for (const other of registry.drops) {
    if (other.day === drop.day) other.featured = other.id === drop.id;
  }
}

for (const d of registry.days) {
  const assigned = registry.drops.filter((x) => x.day === d.day);
  d.dropIds = assigned.map((x) => x.id);
  if (assigned.some((x) => x.status === 'shipped')) d.status = 'shipped';
  else if (assigned.some((x) => x.status === 'building')) d.status = 'building';
  else d.status = 'unlit';
}

registry.updatedAt = new Date().toISOString();
fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');

// Sync Hub README & Mission Control automatically
execFileSync(process.execPath, [path.join(HUB_ROOT, 'scripts', 'sync-hub.mjs')], { stdio: 'inherit' });

console.log(
  `✦ Updated drop "${drop.slug}" -> day: ${drop.day ?? 'banked'}, status: ${drop.status}${drop.featured ? ' (featured)' : ''}`
);
