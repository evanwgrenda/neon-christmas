#!/usr/bin/env node
/**
 * Neon Christmas — Hub-Only Cross-Chat Radar
 *
 * Gives ONE designated Hub conversation (stored privately in memory/private/hub-chat.json)
 * live delta awareness of all other top-level Antigravity conversations, while leaving every
 * other chat 100% isolated (instant `{}` no-op).
 *
 * Modes:
 *   node ./scripts/chat-radar.mjs --set-hub <conversationId>
 *   node ./scripts/chat-radar.mjs --sync [--hours 48] [--dry-run]
 *   node ./scripts/chat-radar.mjs --hook                  (PreInvocation stdin/stdout contract)
 *   node ./scripts/chat-radar.mjs --search "<query>" [--days 14]
 *   node ./scripts/chat-radar.mjs --id <conversationId> [--limit 10]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');
const PRIVATE_DIR = path.join(HUB_ROOT, 'memory', 'private');
const HUB_CONFIG_PATH = path.join(PRIVATE_DIR, 'hub-chat.json');
const STATE_PATH = path.join(PRIVATE_DIR, 'hub-radar-state.json');
const DIGEST_PATH = path.join(PRIVATE_DIR, 'chat-radar-digest.md');

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /\bsk-[0-9A-Za-z\-_]{20,}/g,
  /\bgh[pousr]_[0-9A-Za-z_]{20,}/g,
  /\bxox[baprs]-[0-9A-Za-z\-]{10,}/g,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /(GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|FIREBASE_TOKEN|ANTIGRAVITY_CSRF_TOKEN)\s*[:=]\s*['"]?[^\s'"]{8,}['"]?/gi,
  /\b((?:admin|api|secret|access)\s+key|password|passcode)\s*[:=]?\s*['"]?[A-Za-z0-9._\-!@#$%^&*]{8,}['"]?/gi
];

function redactSecrets(text) {
  if (!text) return '';
  let out = String(text);
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

function safeReadJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, filePath);
}

function getBrainDir(hubCfg) {
  if (hubCfg?.brainDir && fs.existsSync(hubCfg.brainDir)) return hubCfg.brainDir;
  if (process.env.ANTIGRAVITY_APP_DATA_DIR) {
    const candidate = path.join(process.env.ANTIGRAVITY_APP_DATA_DIR, 'brain');
    if (fs.existsSync(candidate)) return candidate;
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
}

function cleanUserText(raw) {
  if (!raw) return '';
  let text = String(raw);
  text = text.replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/g, ' ');
  text = text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, ' ');
  text = text.replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, ' ');
  text = text.replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, ' ');
  const reqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  if (reqMatch) text = reqMatch[1];
  text = text.replace(/\s+/g, ' ').trim();
  return redactSecrets(text);
}

function cleanAssistantText(raw) {
  if (!raw) return '';
  let text = String(raw)
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/\[([^\]]+)\]\(file:\/\/[^)]+\)/g, '$1')
    .replace(/[#*_`>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return redactSecrets(text);
}

function clip(text, maxLen) {
  if (!text || text.length <= maxLen) return text || '';
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

function extractHighlights(text) {
  const urls = new Set();
  const drops = new Set();
  if (!text) return { urls: [], drops: [] };

  for (const m of text.matchAll(/https:\/\/(?:[a-z0-9-]+\.)?grenda\.ai(?:\/[^\s)"'<>`*]+)?|https:\/\/github\.com\/evanwgrenda\/[a-zA-Z0-9._-]+/g)) {
    urls.add(m[0].replace(/[.,;:`*)]+$/, ''));
  }
  for (const m of text.matchAll(/\/drops\/([a-zA-Z0-9._-]+)/g)) {
    drops.add(m[1]);
  }
  return {
    urls: [...urls].slice(0, 4),
    drops: [...drops].slice(0, 4)
  };
}

async function fetchTopLevelConversations() {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !csrf) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`http://${addr}/product.v1.ConversationService/ListConversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': csrf
      },
      body: JSON.stringify({ pageSize: 60, includeArchived: false }),
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    const map = {};
    for (const c of data.conversations || []) {
      if (!c?.id) continue;
      map[c.id] = {
        id: c.id,
        title: redactSecrets(c.annotations?.title || c.state?.summary || '').trim(),
        updateTime: c.state?.updateTime || c.metadata?.createTime || '',
        createTime: c.metadata?.createTime || '',
        runState: c.state?.runState || ''
      };
    }
    return map;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseTranscriptDelta(filePath, afterStepIndex = -1) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);

  let maxStepIndex = afterStepIndex;
  let lastTimestamp = '';
  const userMessages = [];
  let lastAssistant = '';
  const combinedForHighlights = [];
  let firstUserSnippet = '';

  for (const line of lines) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const idx = typeof obj.step_index === 'number' ? obj.step_index : -1;
    if (obj.type === 'USER_INPUT' && !firstUserSnippet) {
      const cleanedFirst = cleanUserText(obj.content);
      if (cleanedFirst) firstUserSnippet = clip(cleanedFirst, 80);
    }

    if (idx <= afterStepIndex) continue;
    if (idx > maxStepIndex) maxStepIndex = idx;
    if (obj.created_at) lastTimestamp = obj.created_at;

    if (obj.type === 'USER_INPUT' && obj.content) {
      const cleaned = cleanUserText(obj.content);
      if (cleaned) {
        userMessages.push(clip(cleaned, 150));
        combinedForHighlights.push(cleaned);
      }
    } else if (obj.type === 'PLANNER_RESPONSE' && obj.content) {
      const cleaned = cleanAssistantText(obj.content);
      if (cleaned) {
        lastAssistant = clip(cleaned, 260);
        combinedForHighlights.push(obj.content);
      }
    }
  }

  const highlights = extractHighlights(combinedForHighlights.join('\n'));
  return {
    maxStepIndex,
    lastTimestamp,
    firstUserSnippet,
    newUserCount: userMessages.length,
    recentUserMessages: userMessages.slice(-3),
    lastAssistant,
    urls: highlights.urls,
    drops: highlights.drops
  };
}

function formatAge(isoOrMs) {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return 'recent';
  const diffMin = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (diffMin < 2) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

async function runSync({ hours = 48, dryRun = false, maxChats = 30 } = {}) {
  const hubCfg = safeReadJson(HUB_CONFIG_PATH, null);
  const hubId = hubCfg?.hubConversationId || process.env.ANTIGRAVITY_CONVERSATION_ID || '';
  const brainDir = getBrainDir(hubCfg);

  const state = safeReadJson(STATE_PATH, {
    knownTopLevel: {},
    watermarks: {},
    lastRunAt: null
  });

  const liveList = await fetchTopLevelConversations();
  const liveFetchSucceeded = Boolean(liveList && Object.keys(liveList).length > 0);
  if (liveFetchSucceeded) {
    state.knownTopLevel = { ...state.knownTopLevel, ...liveList };
  }

  const cutoffMs = Date.now() - hours * 3600 * 1000;
  const liveIds = liveFetchSucceeded ? new Set(Object.keys(liveList)) : null;

  if (!fs.existsSync(brainDir)) {
    return { updates: [], markdown: 'NO_CHANGES', state };
  }

  const candidates = [];
  for (const entry of fs.readdirSync(brainDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const convId = entry.name;
    if (convId === hubId) continue;
    if (liveIds && !liveIds.has(convId)) continue;

    const transcriptPath = path.join(brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl');
    if (!fs.existsSync(transcriptPath)) continue;

    let stat;
    try {
      stat = fs.statSync(transcriptPath);
    } catch {
      continue;
    }

    const prev = state.watermarks[convId];
    if (!prev && stat.mtimeMs < cutoffMs) continue;
    if (prev && stat.mtimeMs <= prev.mtimeMs) continue;

    candidates.push({ convId, transcriptPath, mtimeMs: stat.mtimeMs, prev });
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);

  const updates = [];
  for (const item of candidates) {
    const afterStep = item.prev ? item.prev.lastStepIndex : -1;
    const delta = parseTranscriptDelta(item.transcriptPath, afterStep);

    state.watermarks[item.convId] = {
      mtimeMs: item.mtimeMs,
      lastStepIndex: delta.maxStepIndex,
      lastSyncedAt: new Date().toISOString(),
      title: state.knownTopLevel[item.convId]?.title || item.prev?.title || delta.firstUserSnippet || item.convId.slice(0, 8)
    };

    if (delta.newUserCount === 0) continue;

    const title = state.watermarks[item.convId].title;
    updates.push({
      id: item.convId,
      title,
      age: formatAge(delta.lastTimestamp || item.mtimeMs),
      updatedAt: delta.lastTimestamp || new Date(item.mtimeMs).toISOString(),
      newUserCount: delta.newUserCount,
      recentUserMessages: delta.recentUserMessages,
      lastAssistant: delta.lastAssistant,
      urls: delta.urls,
      drops: delta.drops
    });
    if (updates.length >= maxChats) break;
  }

  state.lastRunAt = new Date().toISOString();

  if (!dryRun) {
    writeJsonAtomic(STATE_PATH, state);
    if (updates.length > 0) {
      appendDigest(updates);
    }
  }

  if (updates.length === 0) {
    return { updates: [], markdown: 'NO_CHANGES', state };
  }

  const lines = [
    `✦ CROSS-CHAT RADAR DELTA (${updates.length} conversation${updates.length === 1 ? '' : 's'} updated)`,
    ''
  ];

  for (const u of updates) {
    lines.push(`- **${u.title}** (\`${u.id.slice(0, 8)}\` · ${u.age} · [open](conversation://${u.id}))`);
    if (u.recentUserMessages.length) {
      lines.push(`  - Asked: ${u.recentUserMessages.map((m) => `"${m}"`).join(' → ')}`);
    }
    if (u.lastAssistant) {
      lines.push(`  - Latest outcome: ${u.lastAssistant}`);
    }
    const extras = [];
    if (u.drops.length) extras.push(`drops: ${u.drops.join(', ')}`);
    if (u.urls.length) extras.push(`links: ${u.urls.join(', ')}`);
    if (extras.length) {
      lines.push(`  - Touched: ${extras.join(' | ')}`);
    }
  }

  return { updates, markdown: lines.join('\n'), state };
}

function appendDigest(updates) {
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  const header = fs.existsSync(DIGEST_PATH)
    ? ''
    : '---\ntype: private-radar\ntitle: Hub Cross-Chat Radar Digest\n---\n\n# ✦ Private Cross-Chat Radar Digest\n\n';
  const stamp = new Date().toISOString();
  const block = [
    `## Sync · ${stamp}`,
    ...updates.map((u) => {
      const parts = [`- **${u.title}** (\`${u.id.slice(0, 8)}\`, ${u.age})`];
      if (u.recentUserMessages.length) parts.push(`  - User: ${u.recentUserMessages.join(' | ')}`);
      if (u.lastAssistant) parts.push(`  - Outcome: ${u.lastAssistant}`);
      if (u.urls.length) parts.push(`  - URLs: ${u.urls.join(', ')}`);
      return parts.join('\n');
    }),
    ''
  ].join('\n');

  const existing = fs.existsSync(DIGEST_PATH) ? fs.readFileSync(DIGEST_PATH, 'utf8') : header;
  // Keep digest bounded to ~400 lines to prevent unbounded local bloat
  const combined = `${existing}${block}\n`.split(/\r?\n/);
  const trimmed = combined.length > 420 ? [...combined.slice(0, 8), '... (older syncs pruned) ...', ...combined.slice(-380)] : combined;
  fs.writeFileSync(DIGEST_PATH, trimmed.join('\n'), { encoding: 'utf8', mode: 0o600 });
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function runHook() {
  try {
    const raw = await readStdin();
    const input = raw.trim() ? JSON.parse(raw) : {};
    const hubCfg = safeReadJson(HUB_CONFIG_PATH, null);

    // Strictly gate: ONLY the designated Hub chat gets cross-chat radar.
    if (!hubCfg?.hubConversationId || input.conversationId !== hubCfg.hubConversationId) {
      process.stdout.write('{}\n');
      return;
    }

    const { updates, markdown } = await runSync({ hours: 48, dryRun: false, maxChats: 8 });
    if (updates.length === 0) {
      process.stdout.write('{}\n');
      return;
    }

    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: `${markdown}\n\n(Private hub-only radar. For deeper recall on any thread, run: node ./scripts/chat-radar.mjs --id <conversationId>)`
            }
          }
        ]
      }) + '\n'
    );
  } catch {
    process.stdout.write('{}\n');
  }
}

async function runSearch(query, days = 14) {
  const hubCfg = safeReadJson(HUB_CONFIG_PATH, null);
  const hubId = hubCfg?.hubConversationId || '';
  const brainDir = getBrainDir(hubCfg);
  const state = safeReadJson(STATE_PATH, { knownTopLevel: {} });
  const liveList = await fetchTopLevelConversations();
  const known = { ...state.knownTopLevel, ...(liveList || {}) };
  const knownIds = new Set(Object.keys(known));
  const cutoffMs = Date.now() - days * 86400 * 1000;
  const qLower = query.toLowerCase();

  const hits = [];
  for (const entry of fs.readdirSync(brainDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === hubId) continue;
    if (knownIds.size > 0 && !knownIds.has(entry.name)) continue;
    const tp = path.join(brainDir, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
    if (!fs.existsSync(tp)) continue;
    const stat = fs.statSync(tp);
    if (stat.mtimeMs < cutoffMs) continue;

    const lines = fs.readFileSync(tp, 'utf8').split(/\r?\n/);
    const snippets = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (obj.type !== 'USER_INPUT' && obj.type !== 'PLANNER_RESPONSE') continue;
      const text = obj.type === 'USER_INPUT' ? cleanUserText(obj.content) : cleanAssistantText(obj.content);
      if (text && text.toLowerCase().includes(qLower)) {
        snippets.push(`[${obj.type === 'USER_INPUT' ? 'User' : 'Agent'}] ${clip(text, 200)}`);
        if (snippets.length >= 3) break;
      }
    }
    if (snippets.length) {
      hits.push({
        id: entry.name,
        title: known[entry.name]?.title || entry.name.slice(0, 8),
        age: formatAge(stat.mtimeMs),
        snippets
      });
    }
  }

  if (hits.length === 0) {
    console.log(`No matching top-level chats found for "${query}" in the last ${days} days.`);
    return;
  }

  for (const h of hits.slice(0, 10)) {
    console.log(`\n## ${h.title} (${h.id} · ${h.age})`);
    for (const s of h.snippets) console.log(`- ${s}`);
  }
}

async function runInspect(convId, limit = 10) {
  const hubCfg = safeReadJson(HUB_CONFIG_PATH, null);
  const brainDir = getBrainDir(hubCfg);
  const tp = path.join(brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(tp)) {
    console.error(`Transcript not found for conversation: ${convId}`);
    process.exit(1);
  }
  const lines = fs.readFileSync(tp, 'utf8').split(/\r?\n/);
  const turns = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (obj.type === 'USER_INPUT' && obj.content) {
      const t = cleanUserText(obj.content);
      if (t) turns.push({ role: 'User', at: obj.created_at || '', text: clip(t, 280) });
    } else if (obj.type === 'PLANNER_RESPONSE' && obj.content) {
      const t = cleanAssistantText(obj.content);
      if (t) turns.push({ role: 'Agent', at: obj.created_at || '', text: clip(t, 400) });
    }
  }
  console.log(`Conversation ${convId} (showing last ${Math.min(limit, turns.length)} of ${turns.length} turns):`);
  for (const t of turns.slice(-limit)) {
    console.log(`- [${t.role} ${t.at}] ${t.text}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--hook')) {
    await runHook();
    return;
  }

  const getArg = (flag, fallback) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };

  if (args.includes('--set-hub')) {
    const id = getArg('--set-hub', process.env.ANTIGRAVITY_CONVERSATION_ID || '');
    if (!id) {
      console.error('Usage: node ./scripts/chat-radar.mjs --set-hub <conversationId>');
      process.exit(1);
    }
    const brainDir = getBrainDir(null);
    writeJsonAtomic(HUB_CONFIG_PATH, {
      hubConversationId: id,
      brainDir,
      updatedAt: new Date().toISOString()
    });
    console.log(`✦ Hub chat set privately in memory/private/hub-chat.json -> ${id}`);
    return;
  }

  if (args.includes('--search')) {
    const q = getArg('--search', '');
    const days = Number(getArg('--days', '14')) || 14;
    await runSearch(q, days);
    return;
  }

  if (args.includes('--id')) {
    const id = getArg('--id', '');
    const limit = Number(getArg('--limit', '10')) || 10;
    await runInspect(id, limit);
    return;
  }

  // Default / --sync
  const hours = Number(getArg('--hours', '48')) || 48;
  const dryRun = args.includes('--dry-run');
  const { markdown } = await runSync({ hours, dryRun });
  console.log(markdown);
}

main().catch((err) => {
  if (process.argv.includes('--hook')) {
    process.stdout.write('{}\n');
  } else {
    console.error(err?.message || err);
    process.exit(1);
  }
});
