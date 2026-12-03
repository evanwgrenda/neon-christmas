#!/usr/bin/env node
/**
 * Neon Mission Control Server + First-Party Neon Telemetry (Zero npm dependencies)
 * - Serves static Mission Control assets from mission-control/
 * - Serves universal cross-site drop-in tracker at GET /t.js
 * - Ingests privacy-safe pageviews & events at POST /api/track
 * - Aggregates live multi-site analytics at GET /api/telemetry?window=24h|7d|all
 * - Persists to Google Cloud Firestore (via REST API + Cloud Run Metadata token) when on GCP,
 *   and falls back cleanly to local .tmp/telemetry-events.json when running locally.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { handleAdminApi, getAdminLocalToken } from './admin-api.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');
const MC_DIR = path.join(HUB_ROOT, 'mission-control');
const LOCAL_STORE_PATH = path.join(HUB_ROOT, '.tmp', 'telemetry-events.json');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4321);
const GCP_PROJECT = process.env.GCP_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || '';
const IS_CLOUD_RUN = Boolean(process.env.K_SERVICE);
const USE_FIRESTORE = Boolean(IS_CLOUD_RUN && GCP_PROJECT);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8'
};

/* ---------- UNIVERSAL DROP-IN TRACKER (/t.js) ---------- */
const TRACKER_JS = `(function(){
  try {
    var s = document.currentScript;
    var endpoint = (s && s.src) ? new URL('/api/track', s.src).href : '/api/track';
    var site = (s && s.getAttribute('data-site')) || location.hostname || 'unknown';
    var params = new URLSearchParams(location.search);
    var utm = params.get('utm_source') || '';
    function send(event, label) {
      var payload = JSON.stringify({
        site: site,
        event: event || 'pageview',
        path: location.pathname || '/',
        origin: location.origin || '',
        title: document.title || '',
        label: label || '',
        referrer: document.referrer || '',
        utmSource: utm
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(endpoint, new Blob([payload], { type: 'text/plain;charset=UTF-8' }));
      } else {
        fetch(endpoint, { method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: payload }).catch(function(){});
      }
    }
    window.neonTrack = send;
    send('pageview', document.title || '');
  } catch (_) {}
})();
`;

/* ---------- FIRESTORE REST CLIENT (CLOUD RUN METADATA AUTH) ---------- */
let cachedToken = { token: null, expiresAt: 0 };

async function getGcpAccessToken() {
  if (cachedToken.token && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }
  const res = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' } }
  );
  if (!res.ok) throw new Error(`Metadata token error: ${res.status}`);
  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000
  };
  return cachedToken.token;
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number') fields[k] = { integerValue: String(Math.trunc(v)) };
    else fields[k] = { stringValue: String(v ?? '') };
  }
  return { fields };
}

function fromFirestoreDoc(doc) {
  const f = doc?.fields || {};
  const out = {};
  for (const [k, val] of Object.entries(f)) {
    if (val.stringValue !== undefined) out[k] = val.stringValue;
    else if (val.integerValue !== undefined) out[k] = Number(val.integerValue);
    else if (val.doubleValue !== undefined) out[k] = Number(val.doubleValue);
    else out[k] = '';
  }
  return out;
}

async function saveEvent(ev) {
  if (USE_FIRESTORE) {
    const token = await getGcpAccessToken();
    const url = `https://firestore.googleapis.com/v1/projects/${GCP_PROJECT}/databases/(default)/documents/telemetry_events`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(toFirestoreFields(ev))
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Firestore write failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    return;
  }

  // Local dev fallback
  fs.mkdirSync(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  let list = [];
  if (fs.existsSync(LOCAL_STORE_PATH)) {
    try {
      list = JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
    } catch {
      list = [];
    }
  }
  list.unshift(ev);
  if (list.length > 2000) list = list.slice(0, 2000);
  fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(list, null, 2), 'utf8');
}

async function loadRecentEvents(limit = 1500) {
  if (USE_FIRESTORE) {
    const token = await getGcpAccessToken();
    const url = `https://firestore.googleapis.com/v1/projects/${GCP_PROJECT}/databases/(default)/documents:runQuery`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'telemetry_events' }],
          orderBy: [{ field: { fieldPath: 'ts' }, direction: 'DESCENDING' }],
          limit
        }
      })
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Firestore query failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    const rows = await res.json();
    return rows.filter((r) => r.document).map((r) => fromFirestoreDoc(r.document));
  }

  if (!fs.existsSync(LOCAL_STORE_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
  } catch {
    return [];
  }
}

/* ---------- EVENT NORMALIZATION & AGGREGATION ---------- */
function cleanStr(val, maxLen = 100) {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeReferrer(refUrl, currentHost, utmSource) {
  if (utmSource) return cleanStr(utmSource, 40).toLowerCase();
  if (!refUrl) return 'direct';
  try {
    const host = new URL(refUrl).hostname.replace(/^www\./, '').toLowerCase();
    if (!host || (currentHost && host === currentHost.toLowerCase())) return 'direct';
    if (host === 't.co' || host.endsWith('twitter.com') || host === 'x.com') return 'x.com';
    if (host.endsWith('linkedin.com') || host === 'lnkd.in') return 'linkedin.com';
    if (host.endsWith('instagram.com') || host === 'l.instagram.com') return 'instagram.com';
    if (host.endsWith('github.com')) return 'github.com';
    return host.slice(0, 50);
  } catch {
    return 'direct';
  }
}

function detectDevice(ua) {
  const s = (ua || '').toLowerCase();
  if (/bot|crawler|spider|headless|uptime|curl|wget|python-requests|googlehc/.test(s)) return 'bot';
  if (/ipad|tablet/.test(s)) return 'tablet';
  if (/mobi|android|iphone/.test(s)) return 'mobile';
  return 'desktop';
}

function extractLocation(headers) {
  const city = cleanStr(headers['x-appengine-city'] || headers['x-client-geo-city'] || '', 40);
  const region = cleanStr(headers['x-appengine-region'] || headers['x-client-geo-region'] || '', 30);
  const country = cleanStr(
    headers['x-appengine-country'] || headers['cf-ipcountry'] || headers['x-client-geo-country'] || '',
    10
  ).toUpperCase();

  if (city && country) return `${city}, ${region ? `${region.toUpperCase()}, ` : ''}${country}`;
  if (country && country !== 'ZZ') return country;
  return 'Unknown';
}

function hashVisitor(dayStr, ip, ua) {
  return crypto.createHash('sha256').update(`${dayStr}|${ip}|${ua}`).digest('hex').slice(0, 12);
}

function readBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        req.destroy();
        reject(new Error('Body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

let telemetryCache = new Map();
let discoverCache = { json: null, expiresAt: 0 };

/* ---------- LIGHTWEIGHT PER-IP RATE LIMITER (/api/track) ---------- */
const TRACK_RATE_LIMIT = 60;
const TRACK_WINDOW_MS = 60_000;
const trackRateMap = new Map();

function checkTrackRateLimit(ip) {
  const key = ip || 'unknown';
  const now = Date.now();
  if (trackRateMap.size > 5000) {
    for (const [k, v] of trackRateMap.entries()) {
      if (now >= v.resetAt) trackRateMap.delete(k);
    }
  }
  const entry = trackRateMap.get(key);
  if (!entry || now >= entry.resetAt) {
    trackRateMap.set(key, { count: 1, resetAt: now + TRACK_WINDOW_MS });
    return true;
  }
  if (entry.count >= TRACK_RATE_LIMIT) return false;
  entry.count++;
  return true;
}

const adminCtx = {
  hubRoot: HUB_ROOT,
  gcpProject: GCP_PROJECT || 'neon-christmas-2026',
  isCloudRun: IS_CLOUD_RUN,
  loadRecentEvents,
  readBody,
  cleanStr,
  getMetadataToken: getGcpAccessToken
};

function decDayFromIso(iso) {
  if (!iso || typeof iso !== 'string') return 1;
  const m = iso.match(/^2026-12-(\d{2})/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 25) return n;
  }
  const now = new Date();
  if (now.getUTCFullYear() === 2026 && now.getUTCMonth() === 11) {
    return Math.min(25, Math.max(1, now.getUTCDate()));
  }
  return 1;
}

async function discoverLiveDrops() {
  const bySlug = new Map();
  const upsert = (slug, patch) => {
    const key = cleanStr(slug, 60).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    if (!key || key === 'mission-control' || key === 'neon-mission-control') return;
    const prev = bySlug.get(key) || {
      id: key,
      slug: key,
      day: patch.day || decDayFromIso(patch.createdAt),
      status: 'shipped',
      category: 'auto-discovered',
      title: key,
      tagline: '',
      repoName: key,
      repoUrl: '',
      liveUrl: '',
      installCmd: '',
      highlights: [],
      sources: []
    };
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'source') {
        if (v && !prev.sources.includes(v)) prev.sources.push(v);
      } else if (v && (!prev[k] || k === 'liveUrl' || k === 'repoUrl')) {
        prev[k] = v;
      }
    }
    bySlug.set(key, prev);
  };

  const githubProbe = async () => {
    const res = await fetch('https://api.github.com/users/evanwgrenda/repos?sort=pushed&per_page=30', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'neon-mission-control' }
    });
    if (!res.ok) return;
    const repos = await res.json();
    for (const r of repos) {
      const topics = Array.isArray(r.topics) ? r.topics : [];
      const isDecSprint = (r.created_at || '') >= '2026-12-01T00:00:00Z';
      const isTagged = topics.includes('neon-christmas') || topics.includes('agy-plugin');
      if (!isDecSprint && !isTagged) continue;
      if (r.name === 'neon-christmas') continue;
      const slug = r.name.replace(/^neon-/, '');
      upsert(slug, {
        source: 'github',
        title: r.name,
        tagline: r.description || 'Auto-discovered public GitHub repository.',
        repoName: r.name,
        repoUrl: r.html_url,
        liveUrl: r.homepage || '',
        installCmd: `agy plugin install ${r.html_url}`,
        createdAt: r.created_at,
        day: decDayFromIso(r.created_at)
      });
    }
  };

  const cloudRunProbe = async () => {
    if (!USE_FIRESTORE) return;
    const token = await getGcpAccessToken();
    const res = await fetch(
      `https://run.googleapis.com/v2/projects/${GCP_PROJECT}/locations/-/services`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return;
    const data = await res.json();
    for (const svc of data.services || []) {
      const name = String(svc.name || '').split('/').pop() || '';
      if (!name || name === 'neon-mission-control') continue;
      upsert(name, {
        source: 'cloudrun',
        title: name,
        tagline: `Live Google Cloud Run service in ${GCP_PROJECT}.`,
        liveUrl: svc.uri || '',
        createdAt: svc.createTime,
        day: decDayFromIso(svc.createTime)
      });
    }
  };

  const telemetryProbe = async () => {
    const events = await loadRecentEvents(400);
    for (const ev of events) {
      if (!ev.site || ev.site === 'mission-control' || ev.site === 'unknown') continue;
      const origin = ev.origin && /^https:\/\//.test(ev.origin) ? ev.origin : '';
      upsert(ev.site, {
        source: 'telemetry',
        title: ev.title || ev.site,
        tagline: 'Auto-discovered via live Neon Telemetry (/t.js) ping.',
        liveUrl: origin,
        createdAt: ev.ts,
        day: decDayFromIso(ev.ts)
      });
    }
  };

  await Promise.allSettled([githubProbe(), cloudRunProbe(), telemetryProbe()]);
  return {
    discoveredAt: new Date().toISOString(),
    drops: [...bySlug.values()]
  };
}

function buildSummary(events, windowKey) {
  const now = Date.now();
  const cutoffMs =
    windowKey === '24h' ? now - 24 * 3600_000 : windowKey === '7d' ? now - 7 * 24 * 3600_000 : 0;
  const activeCutoff = now - 15 * 60_000;

  const filtered = events.filter((e) => {
    if (e.device === 'bot') return false;
    const t = Date.parse(e.ts || '');
    return Number.isFinite(t) && t >= cutoffMs;
  });

  const activeSet = new Set();
  const uniqueSet = new Set();
  const siteMap = new Map();
  const refMap = new Map();
  const locMap = new Map();
  const devMap = new Map();
  const dayMap = new Map();

  let totalViews = 0;
  let repoClicks = 0;
  let installCopies = 0;

  for (const e of filtered) {
    const t = Date.parse(e.ts);
    if (e.visitorHash) {
      uniqueSet.add(e.visitorHash);
      if (t >= activeCutoff) activeSet.add(e.visitorHash);
    }

    if (e.event === 'pageview') totalViews++;
    if (e.event === 'click_repo') repoClicks++;
    if (e.event === 'copy_install') installCopies++;

    const site = e.site || 'unknown';
    if (!siteMap.has(site)) siteMap.set(site, { name: site, views: 0, events: 0, uniques: new Set(), lastSeen: e.ts });
    const sObj = siteMap.get(site);
    sObj.events++;
    if (e.event === 'pageview') sObj.views++;
    if (e.visitorHash) sObj.uniques.add(e.visitorHash);
    if (e.ts > sObj.lastSeen) sObj.lastSeen = e.ts;

    if (e.event === 'pageview') {
      const ref = e.referrerHost || 'direct';
      refMap.set(ref, (refMap.get(ref) || 0) + 1);

      const loc = e.location || 'Unknown';
      locMap.set(loc, (locMap.get(loc) || 0) + 1);

      const dev = e.device || 'desktop';
      devMap.set(dev, (devMap.get(dev) || 0) + 1);

      const day = e.day || e.ts.slice(0, 10);
      if (!dayMap.has(day)) dayMap.set(day, { day, views: 0, uniques: new Set() });
      const dObj = dayMap.get(day);
      dObj.views++;
      if (e.visitorHash) dObj.uniques.add(e.visitorHash);
    }
  }

  const sortEntries = (map) =>
    [...map.entries()]
      .map(([name, views]) => ({ name, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

  return {
    window: windowKey,
    storage: IS_CLOUD_RUN ? 'firestore' : 'local',
    generatedAt: new Date().toISOString(),
    totals: {
      activeNow: activeSet.size,
      totalViews,
      totalEvents: filtered.length,
      uniqueVisitors: uniqueSet.size,
      repoClicks,
      installCopies
    },
    bySite: [...siteMap.values()]
      .map((s) => ({ name: s.name, views: s.views, events: s.events, uniques: s.uniques.size, lastSeen: s.lastSeen }))
      .sort((a, b) => b.views - a.views || b.events - a.events),
    byReferrer: sortEntries(refMap),
    byLocation: sortEntries(locMap),
    byDevice: sortEntries(devMap),
    byDay: [...dayMap.values()]
      .map((d) => ({ day: d.day, views: d.views, uniques: d.uniques.size }))
      .sort((a, b) => a.day.localeCompare(b.day))
      .slice(-7),
    recentFeed: filtered.slice(0, 25).map((e) => ({
      ts: e.ts,
      site: e.site,
      event: e.event,
      path: e.path,
      label: e.label,
      referrer: e.referrerHost,
      location: e.location,
      device: e.device
    }))
  };
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

/* ---------- HTTP SERVER ---------- */
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = parsedUrl.pathname;

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
    return;
  }

  // Universal cross-site tracker script
  if (urlPath === '/t.js') {
    setCorsHeaders(res);
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=300'
    });
    res.end(TRACKER_JS);
    return;
  }

  // Admin API routes (/api/admin/*)
  if (urlPath.startsWith('/api/admin')) {
    await handleAdminApi(req, res, adminCtx);
    return;
  }

  // CORS preflight for telemetry endpoints
  if ((urlPath === '/api/track' || urlPath === '/api/telemetry') && req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Ingest event
  if (urlPath === '/api/track' && req.method === 'POST') {
    setCorsHeaders(res);
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (!checkTrackRateLimit(ip)) {
      res.writeHead(429, {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': '60'
      });
      res.end(JSON.stringify({ error: 'Rate limit exceeded (60 req/min/IP)' }));
      return;
    }

    try {
      const raw = await readBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const ua = String(req.headers['user-agent'] || '');
      const device = detectDevice(ua);

      if (device !== 'bot') {
        const nowIso = new Date().toISOString();
        const dayStr = nowIso.slice(0, 10);
        const originHost = req.headers.origin ? new URL(req.headers.origin).hostname : '';

        const eventDoc = {
          ts: nowIso,
          day: dayStr,
          site: cleanStr(body.site || originHost || 'unknown', 48).toLowerCase(),
          event: cleanStr(body.event || 'pageview', 32).toLowerCase(),
          path: cleanStr(body.path || '/', 160),
          origin: cleanStr(body.origin || req.headers.origin || '', 160),
          title: cleanStr(body.title || '', 120),
          label: cleanStr(body.label || '', 120),
          referrerHost: normalizeReferrer(body.referrer, originHost, body.utmSource),
          utmSource: cleanStr(body.utmSource || '', 40),
          device,
          location: extractLocation(req.headers),
          visitorHash: hashVisitor(dayStr, ip, ua)
        };

        await saveEvent(eventDoc);
        // Allow telemetryCache's 8s TTL to expire naturally instead of wiping on every write
      }
      res.writeHead(204);
      res.end();
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Aggregate telemetry read endpoint
  if (urlPath === '/api/telemetry' && req.method === 'GET') {
    setCorsHeaders(res);
    const windowKey = ['24h', '7d', 'all'].includes(parsedUrl.searchParams.get('window'))
      ? parsedUrl.searchParams.get('window')
      : '7d';

    try {
      const cached = telemetryCache.get(windowKey);
      if (cached && Date.now() < cached.expiresAt) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(cached.json);
        return;
      }

      const events = await loadRecentEvents(1500);
      const summary = buildSummary(events, windowKey);
      const json = JSON.stringify(summary);
      telemetryCache.set(windowKey, { json, expiresAt: Date.now() + 8000 });

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(json);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Auto-discovery endpoint (GitHub + Cloud Run + Live Telemetry pings)
  if (urlPath === '/api/discover' && req.method === 'GET') {
    setCorsHeaders(res);
    try {
      if (discoverCache.json && Date.now() < discoverCache.expiresAt) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(discoverCache.json);
        return;
      }
      const payload = await discoverLiveDrops();
      const json = JSON.stringify(payload);
      discoverCache = { json, expiresAt: Date.now() + 60_000 };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(json);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message, drops: [] }));
    }
    return;
  }

  // Static Mission Control files (including /admin -> admin.html)
  const resolvedRoute =
    urlPath === '/' ? '/index.html' : urlPath === '/admin' || urlPath === '/admin/' ? '/admin.html' : urlPath;
  const safePath = path.normalize(resolvedRoute).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(MC_DIR, safePath);

  if (!filePath.startsWith(MC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();

  // Inject per-session local token ONLY for localhost dev serving /admin (never on Cloud Run)
  if (path.resolve(filePath) === path.resolve(MC_DIR, 'admin.html')) {
    const remoteAddr = String(req.socket?.remoteAddress || '');
    const isLocalSocket =
      remoteAddr === '127.0.0.1' || remoteAddr === '::1' || remoteAddr === '::ffff:127.0.0.1';
    if (!IS_CLOUD_RUN && isLocalSocket) {
      const html = fs.readFileSync(filePath, 'utf8');
      const metaTag = `<meta name="neon-local-token" content="${getAdminLocalToken()}">`;
      const injected = /<\/head>/i.test(html)
        ? html.replace(/<\/head>/i, `  ${metaTag}\n</head>`)
        : `${metaTag}\n${html}`;
      res.writeHead(200, {
        'Content-Type': MIME['.html'],
        'Cache-Control': 'no-store'
      });
      res.end(injected);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME['.html'],
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(
    `✦ Neon Mission Control live at http://${HOST}:${PORT} (telemetry: ${IS_CLOUD_RUN ? `Firestore:${GCP_PROJECT}` : 'local'})`
  );
});
