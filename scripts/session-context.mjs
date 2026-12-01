#!/usr/bin/env node
/**
 * Antigravity SessionStart Hook — Neon Christmas Second Brain Loader
 * Reads a compact digest of registry/days.json (multi-drop + banked buffer),
 * memory/MEMORY.md, memory/TASTE.md, and the latest 2 ship logs (ignoring memory/private/).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');

function safeRead(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

function stripFrontmatter(md) {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '').trim();
}

function truncateLines(text, maxLines) {
  const lines = text.split(/\r?\n/);
  if (lines.length <= maxLines) return text;
  return `${lines.slice(0, maxLines).join('\n')}\n... [truncated — read full file in memory/]`;
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  try {
    const rawInput = await readStdin();
    let hookInput = {};
    if (rawInput.trim()) {
      try {
        hookInput = JSON.parse(rawInput);
      } catch {
        hookInput = {};
      }
    }

    const registryRaw = safeRead(path.join(HUB_ROOT, 'registry', 'days.json'));
    const registry = registryRaw ? JSON.parse(registryRaw) : { days: [], drops: [] };
    const days = registry.days || [];
    const drops = registry.drops || [];

    const litDays = days.filter((d) => d.status === 'shipped');
    const shippedDrops = drops.filter((d) => d.status === 'shipped');
    const buildingDrops = drops.filter((d) => d.status === 'building');
    const bankedDrops = drops.filter((d) => d.status === 'banked');
    const nextUnlitDay = days.find((d) => d.status === 'unlit');

    const memoryText = truncateLines(
      stripFrontmatter(safeRead(path.join(HUB_ROOT, 'memory', 'MEMORY.md'))),
      45
    );

    const tasteDigest = [
      'Tokens: --bg-void #070301 | --surface-wire #160D08 | --neon-core #FFF3D6 | --neon-amber #FF7A1A | --neon-ember #B83800 | --text-muted #8C7365',
      'Rules: Warm amber glass-tube neon on quiet pitch-black void (~90% dark). Zero purple/cyan AI slop. Day-agnostic repos (evanwgrenda/neon-<slug>).'
    ].join('\n');

    const shipLogsDir = path.join(HUB_ROOT, 'memory', 'ship-logs');
    let recentLogs = [];
    if (fs.existsSync(shipLogsDir)) {
      const files = fs
        .readdirSync(shipLogsDir)
        .filter((f) => /^(?:day-\d{2}|drop-).*\.md$/.test(f))
        .sort()
        .slice(-3);
      recentLogs = files.map((file) => {
        const content = stripFrontmatter(safeRead(path.join(shipLogsDir, file)));
        const firstHeading = content.split(/\r?\n/).find((l) => l.startsWith('#')) || file;
        return `- ${file}: ${firstHeading.replace(/^#+\s*/, '')}`;
      });
    }

    const statusLine = [
      `Days Lit: ${litDays.length}/25`,
      `Drops Shipped: ${shippedDrops.length}`,
      `Banked Buffer: ${bankedDrops.length}`,
      buildingDrops.length ? `Building: ${buildingDrops.map((d) => d.slug).join(', ')}` : null,
      nextUnlitDay ? `Next Unlit Day: Day ${String(nextUnlitDay.day).padStart(2, '0')} (${nextUnlitDay.theme})` : 'All 25 days lit!'
    ]
      .filter(Boolean)
      .join(' | ');

    const cwdNote = hookInput.cwd ? `Active CWD: ${hookInput.cwd}` : `Hub Root: ${HUB_ROOT}`;

    const message = [
      '✦ NEON CHRISTMAS — SECOND BRAIN CONTEXT (SessionStart)',
      `${statusLine}`,
      `${cwdNote}`,
      '',
      '### Visual & Taste Guardrails (memory/TASTE.md)',
      tasteDigest,
      '',
      '### Recent Ship Logs',
      recentLogs.length ? recentLogs.join('\n') : '- None yet',
      '',
      '### Institutional Memory Digest (memory/MEMORY.md)',
      memoryText || '(Empty)'
    ].join('\n');

    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: message
            }
          }
        ]
      }) + '\n'
    );
  } catch {
    process.stdout.write('{}\n');
  }
}

main();
