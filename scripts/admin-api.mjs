/**
 * Neon Christmas Admin Telemetry & Cost Controls API (Zero npm dependencies)
 * - Exports handleAdminApi(req, res, ctx)
 * - GET  /api/admin/health
 * - GET  /api/admin/overview?window=24h|7d|30d&site=all|<slug>
 * - POST /api/admin/controls/:slug
 * - POST /api/admin/antigravity/run
 * - POST /api/admin/alerts/check
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const DEFAULT_GCP_PROJECT = 'neon-christmas-2026';
const DEFAULT_GCP_REGION = 'us-west1';

// Transparent GCP list rates (us-west1 Tier 1)
const RATES = {
  cloudRun: {
    vcpuSec: 0.000024,
    gibSec: 0.0000025,
    perRequest: 0.40 / 1_000_000,
    monthlyFreeVcpuSec: 180_000,
    monthlyFreeGibSec: 360_000,
    monthlyFreeRequests: 2_000_000
  },
  firestore: {
    perRead: 0.06 / 100_000,
    perWrite: 0.18 / 100_000,
    dailyFreeReads: 50_000,
    dailyFreeWrites: 20_000
  },
  gemini: {
    audioOutPerToken: 12.0 / 1_000_000,
    textOutPerToken: 2.0 / 1_000_000
  }
};

/* ---------- PER-SESSION LOCAL TOKEN (IN-MEMORY ONLY; NEVER LOG) ---------- */
const LOCAL_SESSION_TOKEN = crypto.randomBytes(32).toString('hex');

export function getAdminLocalToken() {
  return LOCAL_SESSION_TOKEN;
}

/* ---------- IN-MEMORY CACHES ---------- */
let localGcloudTokenCache = { token: null, source: 'offline-fallback', expiresAt: 0 };
let gcpMetricsCache = new Map(); // windowKey -> { data, expiresAt }
let overviewCache = new Map();   // `${windowKey}:${siteFilter}` -> { json, expiresAt }

export function invalidateAdminCache() {
  overviewCache.clear();
  gcpMetricsCache.clear();
}

/* ---------- HELPERS ---------- */
function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function checkSameOrigin(req, res, ctx) {
  const rawOrigin = req.headers.origin;
  if (rawOrigin !== undefined && String(rawOrigin).trim() !== '') {
    const origin = String(rawOrigin).trim().toLowerCase();
    const host = String(req.headers.host || '').trim().toLowerCase();
    if (!host || (origin !== `http://${host}` && origin !== `https://${host}`)) {
      sendJson(res, 403, { error: 'Cross-origin requests are forbidden on /api/admin' });
      return false;
    }
  }

  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    const localToken = String(req.headers['x-neon-local-token'] || '').trim();
    const allowEmbeddedLocalIframe =
      secFetchSite === 'cross-site' &&
      Boolean(ctx) &&
      !ctx.isCloudRun &&
      isLocalRequest(req) &&
      safeKeyEqual(localToken, LOCAL_SESSION_TOKEN);
    if (!allowEmbeddedLocalIframe) {
      sendJson(res, 403, { error: 'Cross-site requests are forbidden on /api/admin' });
      return false;
    }
  }

  return true;
}

function roundUsd(n) {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 10000) / 10000;
}

function round1(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10) / 10;
}

function isLocalRequest(req) {
  const addr = String(req.socket?.remoteAddress || '');
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function safeKeyEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAuthMode(ctx) {
  const key = (process.env.NEON_ADMIN_KEY || '').trim();
  if (key) return 'key-protected';
  if (ctx.isCloudRun) {
    return process.env.NEON_ADMIN_PUBLIC_READ === 'true' ? 'cloud-readonly' : 'cloud-locked';
  }
  return 'local-token';
}

function checkAuth(req, res, ctx, isWrite) {
  const configuredKey = (process.env.NEON_ADMIN_KEY || '').trim();
  const authMode = getAuthMode(ctx);

  if (configuredKey) {
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const xKey = String(req.headers['x-admin-key'] || '').trim();
    const provided = bearer || xKey;

    if (!safeKeyEqual(provided, configuredKey)) {
      sendJson(res, 401, {
        error: 'Admin key required',
        authRequired: true,
        authMode
      });
      return { ok: false, authMode };
    }
    return { ok: true, authMode };
  }

  if (authMode === 'cloud-locked') {
    sendJson(res, 401, {
      error: 'Admin dashboard is locked on Cloud Run. Set NEON_ADMIN_KEY to unlock.',
      authRequired: true,
      authMode: 'cloud-locked'
    });
    return { ok: false, authMode };
  }

  if (isWrite) {
    if (ctx.isCloudRun) {
      sendJson(res, 403, {
        error: 'Admin writes are disabled on Cloud Run until NEON_ADMIN_KEY is configured.',
        authMode
      });
      return { ok: false, authMode };
    }
    if (!isLocalRequest(req)) {
      sendJson(res, 403, {
        error: 'Admin writes without NEON_ADMIN_KEY are restricted to localhost.',
        authMode
      });
      return { ok: false, authMode };
    }
    const localToken = String(req.headers['x-neon-local-token'] || '').trim();
    if (!safeKeyEqual(localToken, LOCAL_SESSION_TOKEN)) {
      sendJson(res, 403, {
        error: 'Missing or invalid local session token',
        authMode
      });
      return { ok: false, authMode };
    }
  }

  return { ok: true, authMode };
}

/* ---------- GCP AUTH TOKEN ---------- */
async function getAdminGcpToken(ctx) {
  if (ctx.isCloudRun) {
    try {
      const token = await ctx.getMetadataToken();
      return { token, source: 'metadata' };
    } catch {
      return { token: null, source: 'offline-fallback' };
    }
  }

  if (Date.now() < localGcloudTokenCache.expiresAt) {
    return { token: localGcloudTokenCache.token, source: localGcloudTokenCache.source };
  }

  try {
    const { stdout } = await execFileAsync('gcloud', ['auth', 'print-access-token'], {
      timeout: 4000,
      maxBuffer: 64 * 1024
    });
    const token = String(stdout || '').trim();
    if (token) {
      localGcloudTokenCache = {
        token,
        source: 'gcloud-local',
        expiresAt: Date.now() + 10 * 60_000
      };
      return { token, source: 'gcloud-local' };
    }
  } catch {
    // Graceful fallback when gcloud is unavailable or unauthenticated
  }

  localGcloudTokenCache = {
    token: null,
    source: 'offline-fallback',
    expiresAt: Date.now() + 30_000
  };
  return { token: null, source: 'offline-fallback' };
}

/* ---------- PARSERS FOR CLOUD RUN CONFIG ---------- */
function parseCpuCount(cpuStr) {
  const s = String(cpuStr || '1').trim();
  if (s.endsWith('m')) return Math.max(0.08, Number(s.slice(0, -1)) / 1000) || 1;
  return Number(s) || 1;
}

function parseMemoryGiB(memStr) {
  const s = String(memStr || '512Mi').trim();
  const m = s.match(/^([\d.]+)\s*(Ki|Mi|Gi|Ti|K|M|G|T)?$/i);
  if (!m) return 0.5;
  const val = Number(m[1]);
  const unit = (m[2] || '').toLowerCase();
  if (unit === 'gi' || unit === 'g') return val;
  if (unit === 'mi' || unit === 'm') return val / 1024;
  if (unit === 'ki' || unit === 'k') return val / (1024 * 1024);
  if (unit === 'ti' || unit === 't') return val * 1024;
  return val / (1024 ** 3);
}

function parseTimeoutSec(timeoutStr) {
  const m = String(timeoutStr || '300s').match(/^(\d+)/);
  return m ? Number(m[1]) : 300;
}

/* ---------- LIVE GCP QUERIES ---------- */
async function fetchCloudRunServices(token, projectId, region = DEFAULT_GCP_REGION) {
  const url = `https://run.googleapis.com/v2/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(region)}/services`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) throw new Error(`Cloud Run API ${res.status}`);
  const data = await res.json();

  return (data.services || []).map((svc) => {
    const name = String(svc.name || '').split('/').pop() || '';
    const template = svc.template || {};
    const scaling = template.scaling || {};
    const serviceScaling = svc.scaling || {};
    const container = (template.containers || [])[0] || {};
    const limits = container.resources?.limits || {};

    const minInstanceCount = Number(scaling.minInstanceCount ?? 0);
    const maxInstanceCount =
      scaling.maxInstanceCount != null ? Number(scaling.maxInstanceCount) : null;
    const serviceMaxInstances =
      serviceScaling.maxInstanceCount != null ? Number(serviceScaling.maxInstanceCount) : null;
    const effectiveMaxInstances = maxInstanceCount ?? serviceMaxInstances;
    const concurrency = Number(template.maxInstanceRequestConcurrency ?? 80);
    const cpu = String(limits.cpu || '1');
    const memory = String(limits.memory || '512Mi');
    const timeout = String(template.timeout || '300s');

    return {
      name,
      uri: svc.uri || '',
      latestReadyRevision: String(svc.latestReadyRevision || '').split('/').pop() || '',
      minInstanceCount,
      maxInstanceCount,
      serviceMaxInstances,
      effectiveMaxInstances,
      concurrency,
      maxConcurrentUsers: effectiveMaxInstances != null ? effectiveMaxInstances * concurrency : null,
      cpu,
      cpuNum: parseCpuCount(cpu),
      memory,
      memoryGiB: parseMemoryGiB(memory),
      timeout,
      timeoutSec: parseTimeoutSec(timeout),
      ingress: svc.ingress || 'INGRESS_TRAFFIC_ALL'
    };
  });
}

async function fetchBillingBudgetState(token, projectId, billingAccount) {
  const result = {
    budgetsApiEnabled: null,
    budgets: []
  };

  try {
    const suUrl = `https://serviceusage.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/services/billingbudgets.googleapis.com`;
    const suRes = await fetch(suUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000)
    });
    if (suRes.ok) {
      const suData = await suRes.json();
      result.budgetsApiEnabled = suData.state === 'ENABLED';
    }
  } catch {
    // Ignore transient serviceusage lookup failure
  }

  const acct = String(billingAccount || '').replace(/^billingAccounts\//, '').trim();
  if (acct && result.budgetsApiEnabled !== false) {
    try {
      const bUrl = `https://billingbudgets.googleapis.com/v1/billingAccounts/${encodeURIComponent(acct)}/budgets`;
      const bRes = await fetch(bUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Goog-User-Project': projectId
        },
        signal: AbortSignal.timeout(5000)
      });
      if (bRes.ok) {
        const bData = await bRes.json();
        result.budgetsApiEnabled = true;
        result.budgets = Array.isArray(bData.budgets) ? bData.budgets : [];
      }
    } catch {
      // Cloud Run compute SA may lack billing-account read permission; fall back to registry
    }
  }

  return result;
}

async function fetchMonitoringSeries(token, projectId, filter, startIso, endIso, alignSeconds) {
  const params = new URLSearchParams({
    filter,
    'interval.startTime': startIso,
    'interval.endTime': endIso,
    'aggregation.alignmentPeriod': `${alignSeconds}s`,
    'aggregation.perSeriesAligner': 'ALIGN_SUM',
    pageSize: '500'
  });
  const url = `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(projectId)}/timeSeries?${params.toString()}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Monitoring API ${res.status}: ${txt.slice(0, 120)}`);
  }
  const data = await res.json();
  return Array.isArray(data.timeSeries) ? data.timeSeries : [];
}

function pointValue(pt) {
  const v = pt?.value;
  if (!v) return 0;
  if (v.int64Value !== undefined) return Number(v.int64Value) || 0;
  if (v.doubleValue !== undefined) return Number(v.doubleValue) || 0;
  return 0;
}

function pointDay(pt) {
  return String(pt?.interval?.endTime || pt?.interval?.startTime || '').slice(0, 10);
}

async function loadLiveGcpData(ctx, windowKey) {
  const cached = gcpMetricsCache.get(windowKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const projectId = ctx.gcpProject || DEFAULT_GCP_PROJECT;
  const windowDays = windowKey === '24h' ? 1 : windowKey === '7d' ? 7 : 30;
  const alignSeconds = windowKey === '24h' ? 3600 : 86400;
  const endMs = Date.now();
  const startMs = endMs - windowDays * 24 * 3600_000;
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(endMs).toISOString();

  const { token } = await getAdminGcpToken(ctx);
  if (!token) {
    const fallback = {
      cloudRunStatus: 'fallback',
      monitoringStatus: 'fallback',
      cloudRunConfigs: [],
      billingState: { budgetsApiEnabled: null, budgets: [] },
      spend: buildSpendPayload(windowDays, [], {}, {}, {})
    };
    gcpMetricsCache.set(windowKey, { data: fallback, expiresAt: Date.now() + 20_000 });
    return fallback;
  }

  const registryForBilling = loadBaselineRegistry(ctx.hubRoot);
  const billingAccount = registryForBilling?.gcp?.billingAccount || 'billingAccounts/01ADDF-2EAA33-156A30';

  const results = await Promise.allSettled([
    fetchCloudRunServices(token, projectId, DEFAULT_GCP_REGION),
    fetchMonitoringSeries(token, projectId, 'metric.type="run.googleapis.com/request_count"', startIso, endIso, alignSeconds),
    fetchMonitoringSeries(token, projectId, 'metric.type="run.googleapis.com/container/billable_instance_time"', startIso, endIso, alignSeconds),
    fetchMonitoringSeries(token, projectId, 'metric.type="firestore.googleapis.com/document/read_count"', startIso, endIso, alignSeconds),
    fetchMonitoringSeries(token, projectId, 'metric.type="firestore.googleapis.com/document/write_count"', startIso, endIso, alignSeconds),
    fetchMonitoringSeries(
      token,
      projectId,
      'metric.type="serviceruntime.googleapis.com/api/request_count" AND resource.labels.service="generativelanguage.googleapis.com"',
      startIso,
      endIso,
      alignSeconds
    ),
    fetchMonitoringSeries(
      token,
      projectId,
      'metric.type="generativelanguage.googleapis.com/generate_content_usage_output_token_count"',
      startIso,
      endIso,
      alignSeconds
    ),
    fetchBillingBudgetState(token, projectId, billingAccount)
  ]);

  const [crRes, reqRes, billRes, fsReadRes, fsWriteRes, gemReqRes, gemTokRes, billingRes] = results;
  const billingState = billingRes.status === 'fulfilled'
    ? billingRes.value
    : { budgetsApiEnabled: null, budgets: [] };

  const cloudRunStatus = crRes.status === 'fulfilled' ? 'live' : 'fallback';
  const cloudRunConfigs = crRes.status === 'fulfilled' ? crRes.value : [];

  const monitoringSucceeded = [reqRes, billRes, fsReadRes, fsWriteRes, gemReqRes, gemTokRes].some(
    (r) => r.status === 'fulfilled'
  );
  const monitoringStatus = monitoringSucceeded ? 'live' : 'fallback';

  const runMetrics = {
    requestsByService: new Map(),
    errorsByService: new Map(),
    billableSecByService: new Map(),
    peakReqsPerSecByService: new Map(),
    dailyRunByDay: new Map()
  };

  if (reqRes.status === 'fulfilled') {
    const bucketReqsBySvc = new Map();
    for (const ts of reqRes.value) {
      const svc = ts.resource?.labels?.service_name || 'unknown';
      const codeClass = ts.metric?.labels?.response_code_class || '';
      for (const pt of ts.points || []) {
        const val = pointValue(pt);
        runMetrics.requestsByService.set(svc, (runMetrics.requestsByService.get(svc) || 0) + val);
        if (codeClass === '5xx' || codeClass === '4xx') {
          runMetrics.errorsByService.set(svc, (runMetrics.errorsByService.get(svc) || 0) + val);
        }
        const bucketKey = String(pt?.interval?.endTime || pt?.interval?.startTime || '');
        if (bucketKey) {
          if (!bucketReqsBySvc.has(svc)) bucketReqsBySvc.set(svc, new Map());
          const svcBuckets = bucketReqsBySvc.get(svc);
          svcBuckets.set(bucketKey, (svcBuckets.get(bucketKey) || 0) + val);
        }
        const day = pointDay(pt);
        if (day) {
          const entry = runMetrics.dailyRunByDay.get(day) || { reqs: 0, vcpuSec: 0, gibSec: 0 };
          entry.reqs += val;
          runMetrics.dailyRunByDay.set(day, entry);
        }
      }
    }
    for (const [svc, svcBuckets] of bucketReqsBySvc.entries()) {
      let maxBucket = 0;
      for (const v of svcBuckets.values()) {
        if (v > maxBucket) maxBucket = v;
      }
      runMetrics.peakReqsPerSecByService.set(svc, round1(maxBucket / Math.max(1, alignSeconds)));
    }
  }

  const configByName = new Map(cloudRunConfigs.map((c) => [c.name, c]));

  if (billRes.status === 'fulfilled') {
    for (const ts of billRes.value) {
      const svc = ts.resource?.labels?.service_name || 'unknown';
      const cfg = configByName.get(svc) || { cpuNum: 1, memoryGiB: 0.5 };
      for (const pt of ts.points || []) {
        const sec = pointValue(pt);
        runMetrics.billableSecByService.set(svc, (runMetrics.billableSecByService.get(svc) || 0) + sec);
        const day = pointDay(pt);
        if (day) {
          const entry = runMetrics.dailyRunByDay.get(day) || { reqs: 0, vcpuSec: 0, gibSec: 0 };
          entry.vcpuSec += sec * cfg.cpuNum;
          entry.gibSec += sec * cfg.memoryGiB;
          runMetrics.dailyRunByDay.set(day, entry);
        }
      }
    }
  }

  const fsMetrics = { reads: 0, writes: 0, dailyByDay: new Map() };
  if (fsReadRes.status === 'fulfilled') {
    for (const ts of fsReadRes.value) {
      for (const pt of ts.points || []) {
        const val = pointValue(pt);
        fsMetrics.reads += val;
        const day = pointDay(pt);
        if (day) {
          const d = fsMetrics.dailyByDay.get(day) || { reads: 0, writes: 0 };
          d.reads += val;
          fsMetrics.dailyByDay.set(day, d);
        }
      }
    }
  }
  if (fsWriteRes.status === 'fulfilled') {
    for (const ts of fsWriteRes.value) {
      for (const pt of ts.points || []) {
        const val = pointValue(pt);
        fsMetrics.writes += val;
        const day = pointDay(pt);
        if (day) {
          const d = fsMetrics.dailyByDay.get(day) || { reads: 0, writes: 0 };
          d.writes += val;
          fsMetrics.dailyByDay.set(day, d);
        }
      }
    }
  }

  const gemMetrics = { requests: 0, outputTokens: 0, byModelMap: new Map(), dailyByDay: new Map() };
  if (gemReqRes.status === 'fulfilled') {
    for (const ts of gemReqRes.value) {
      for (const pt of ts.points || []) {
        gemMetrics.requests += pointValue(pt);
      }
    }
  }
  if (gemTokRes.status === 'fulfilled') {
    for (const ts of gemTokRes.value) {
      const model = ts.metric?.labels?.model || ts.resource?.labels?.model || 'gemini-live';
      const modality = (ts.metric?.labels?.output_modality || 'text').toLowerCase();
      const key = `${model}::${modality}`;
      const rate = modality === 'audio' ? RATES.gemini.audioOutPerToken : RATES.gemini.textOutPerToken;
      for (const pt of ts.points || []) {
        const val = pointValue(pt);
        gemMetrics.outputTokens += val;
        const prev = gemMetrics.byModelMap.get(key) || { model, modality, outputTokens: 0, estimatedUsd: 0 };
        prev.outputTokens += val;
        prev.estimatedUsd = roundUsd(prev.outputTokens * rate);
        gemMetrics.byModelMap.set(key, prev);

        const day = pointDay(pt);
        if (day) {
          gemMetrics.dailyByDay.set(day, (gemMetrics.dailyByDay.get(day) || 0) + val * rate);
        }
      }
    }
  }

  const payload = {
    cloudRunStatus,
    monitoringStatus,
    cloudRunConfigs,
    billingState,
    spend: buildSpendPayload(windowDays, cloudRunConfigs, runMetrics, fsMetrics, gemMetrics)
  };

  gcpMetricsCache.set(windowKey, { data: payload, expiresAt: Date.now() + 60_000 });
  return payload;
}

function buildSpendPayload(windowDays, cloudRunConfigs, runMetrics, fsMetrics, gemMetrics) {
  const projFactor = 30 / windowDays;
  const serviceNames = new Set([
    ...cloudRunConfigs.map((c) => c.name),
    ...(runMetrics.requestsByService ? runMetrics.requestsByService.keys() : []),
    ...(runMetrics.billableSecByService ? runMetrics.billableSecByService.keys() : [])
  ]);
  const configByName = new Map(cloudRunConfigs.map((c) => [c.name, c]));

  let totalRunReqs = 0;
  let totalVcpuSec = 0;
  let totalGibSec = 0;
  const cloudRunServices = [];

  for (const name of serviceNames) {
    if (!name) continue;
    const cfg = configByName.get(name) || {
      name,
      cpu: '1',
      cpuNum: 1,
      memory: '512Mi',
      memoryGiB: 0.5,
      minInstanceCount: 0,
      maxInstanceCount: null,
      effectiveMaxInstances: null,
      concurrency: 80,
      timeout: '300s',
      uri: '',
      latestReadyRevision: ''
    };
    const requests = Math.round(runMetrics.requestsByService?.get(name) || 0);
    const errors = Math.round(runMetrics.errorsByService?.get(name) || 0);
    const billableSec = round1(runMetrics.billableSecByService?.get(name) || 0);
    const vcpuSec = round1(billableSec * cfg.cpuNum);
    const gibSec = round1(billableSec * cfg.memoryGiB);
    const grossUsd = roundUsd(
      vcpuSec * RATES.cloudRun.vcpuSec +
      gibSec * RATES.cloudRun.gibSec +
      requests * RATES.cloudRun.perRequest
    );

    totalRunReqs += requests;
    totalVcpuSec += vcpuSec;
    totalGibSec += gibSec;

    cloudRunServices.push({
      name,
      requests,
      errors,
      billableSec,
      vcpuSec,
      gibSec,
      peakReqsPerSec: round1(runMetrics.peakReqsPerSecByService?.get(name) || 0),
      cpu: cfg.cpu,
      memory: cfg.memory,
      minInstances: cfg.minInstanceCount,
      maxInstances: cfg.maxInstanceCount,
      effectiveMaxInstances: cfg.effectiveMaxInstances,
      concurrency: cfg.concurrency,
      grossUsd,
      projected30dGrossUsd: roundUsd(grossUsd * projFactor),
      uri: cfg.uri,
      latestReadyRevision: cfg.latestReadyRevision
    });
  }
  cloudRunServices.sort((a, b) => b.billableSec - a.billableSec || b.requests - a.requests);

  // Cloud Run free tier prorated to window
  const freeVcpuWin = RATES.cloudRun.monthlyFreeVcpuSec * (windowDays / 30);
  const freeGibWin = RATES.cloudRun.monthlyFreeGibSec * (windowDays / 30);
  const freeReqsWin = RATES.cloudRun.monthlyFreeRequests * (windowDays / 30);

  const cloudRunNetUsd = roundUsd(
    Math.max(0, totalVcpuSec - freeVcpuWin) * RATES.cloudRun.vcpuSec +
    Math.max(0, totalGibSec - freeGibWin) * RATES.cloudRun.gibSec +
    Math.max(0, totalRunReqs - freeReqsWin) * RATES.cloudRun.perRequest
  );
  const cloudRunProj30dUsd = roundUsd(
    Math.max(0, totalVcpuSec * projFactor - RATES.cloudRun.monthlyFreeVcpuSec) * RATES.cloudRun.vcpuSec +
    Math.max(0, totalGibSec * projFactor - RATES.cloudRun.monthlyFreeGibSec) * RATES.cloudRun.gibSec +
    Math.max(0, totalRunReqs * projFactor - RATES.cloudRun.monthlyFreeRequests) * RATES.cloudRun.perRequest
  );
  const cloudRunFreePct = Math.min(
    100,
    round1(
      Math.max(
        totalVcpuSec / Math.max(1, freeVcpuWin),
        totalGibSec / Math.max(1, freeGibWin),
        totalRunReqs / Math.max(1, freeReqsWin)
      ) * 100
    )
  );

  // Firestore
  const fsReads = Math.round(fsMetrics.reads || 0);
  const fsWrites = Math.round(fsMetrics.writes || 0);
  const freeReadsWin = RATES.firestore.dailyFreeReads * windowDays;
  const freeWritesWin = RATES.firestore.dailyFreeWrites * windowDays;
  const fsUsd = roundUsd(
    Math.max(0, fsReads - freeReadsWin) * RATES.firestore.perRead +
    Math.max(0, fsWrites - freeWritesWin) * RATES.firestore.perWrite
  );
  const fsProj30dUsd = roundUsd(
    Math.max(0, fsReads * projFactor - RATES.firestore.dailyFreeReads * 30) * RATES.firestore.perRead +
    Math.max(0, fsWrites * projFactor - RATES.firestore.dailyFreeWrites * 30) * RATES.firestore.perWrite
  );
  const readFreePct = Math.min(100, round1((fsReads / Math.max(1, freeReadsWin)) * 100));
  const writeFreePct = Math.min(100, round1((fsWrites / Math.max(1, freeWritesWin)) * 100));

  // Gemini API
  const gemRequests = Math.round(gemMetrics.requests || 0);
  const gemOutputTokens = Math.round(gemMetrics.outputTokens || 0);
  const gemByModel = [...(gemMetrics.byModelMap?.values() || [])].sort(
    (a, b) => b.outputTokens - a.outputTokens
  );
  const gemUsd = roundUsd(gemByModel.reduce((acc, m) => acc + m.estimatedUsd, 0));
  const gemProj30dUsd = roundUsd(gemUsd * projFactor);

  // Daily spend buckets
  const allDays = new Set([
    ...(runMetrics.dailyRunByDay?.keys() || []),
    ...(fsMetrics.dailyByDay?.keys() || []),
    ...(gemMetrics.dailyByDay?.keys() || [])
  ]);
  const dailySpend = [...allDays]
    .sort((a, b) => a.localeCompare(b))
    .map((day) => {
      const r = runMetrics.dailyRunByDay?.get(day) || { reqs: 0, vcpuSec: 0, gibSec: 0 };
      const f = fsMetrics.dailyByDay?.get(day) || { reads: 0, writes: 0 };
      const gUsd = gemMetrics.dailyByDay?.get(day) || 0;

      const dayRunUsd = roundUsd(
        Math.max(0, r.vcpuSec - RATES.cloudRun.monthlyFreeVcpuSec / 30) * RATES.cloudRun.vcpuSec +
        Math.max(0, r.gibSec - RATES.cloudRun.monthlyFreeGibSec / 30) * RATES.cloudRun.gibSec +
        Math.max(0, r.reqs - RATES.cloudRun.monthlyFreeRequests / 30) * RATES.cloudRun.perRequest
      );
      const dayFsUsd = roundUsd(
        Math.max(0, f.reads - RATES.firestore.dailyFreeReads) * RATES.firestore.perRead +
        Math.max(0, f.writes - RATES.firestore.dailyFreeWrites) * RATES.firestore.perWrite
      );
      const dayGemUsd = roundUsd(gUsd);
      return {
        day,
        cloudRunUsd: dayRunUsd,
        firestoreUsd: dayFsUsd,
        geminiUsd: dayGemUsd,
        totalUsd: roundUsd(dayRunUsd + dayFsUsd + dayGemUsd)
      };
    });

  const totalEstimatedUsd = roundUsd(cloudRunNetUsd + fsUsd + gemUsd);
  const projected30dUsd = roundUsd(cloudRunProj30dUsd + fsProj30dUsd + gemProj30dUsd);

  const services = [
    {
      id: 'cloud-run',
      name: 'Cloud Run',
      category: 'Compute',
      usageSummary: `${totalRunReqs.toLocaleString()} reqs · ${Math.round(totalVcpuSec).toLocaleString()} vCPU-s · ${Math.round(totalGibSec).toLocaleString()} GiB-s`,
      freeTierPct: cloudRunFreePct,
      estimatedUsd: cloudRunNetUsd,
      projected30dUsd: cloudRunProj30dUsd,
      details: cloudRunServices.map((s) => `${s.name}: ${s.requests} reqs, ${s.billableSec}s (${s.cpu} vCPU / ${s.memory})`)
    },
    {
      id: 'firestore',
      name: 'Cloud Firestore',
      category: 'Database',
      usageSummary: `${fsReads.toLocaleString()} reads · ${fsWrites.toLocaleString()} writes (free tier: 50k/20k daily)`,
      freeTierPct: Math.max(readFreePct, writeFreePct),
      estimatedUsd: fsUsd,
      projected30dUsd: fsProj30dUsd,
      details: [
        `Reads: ${fsReads.toLocaleString()} (${readFreePct}% of window free tier)`,
        `Writes: ${fsWrites.toLocaleString()} (${writeFreePct}% of window free tier)`
      ]
    },
    {
      id: 'gemini-api',
      name: 'Gemini API',
      category: 'AI / Realtime Audio',
      usageSummary: `${gemRequests.toLocaleString()} API calls · ${gemOutputTokens.toLocaleString()} output tokens`,
      freeTierPct: gemOutputTokens > 0 ? 100 : 0,
      estimatedUsd: gemUsd,
      projected30dUsd: gemProj30dUsd,
      details: gemByModel.length
        ? gemByModel.map((m) => `${m.model} (${m.modality}): ${m.outputTokens.toLocaleString()} tokens (~$${m.estimatedUsd.toFixed(4)})`)
        : ['No billable Gemini tokens recorded in this window']
    },
    {
      id: 'storage-hosting',
      name: 'GCS & Vercel Static',
      category: 'Storage & CDN',
      usageSummary: '2 GCS buckets (us-west1) · 1 Vercel static portfolio',
      freeTierPct: 1,
      estimatedUsd: 0,
      projected30dUsd: 0,
      details: [
        'neon-christmas-2026-media & run-sources buckets (Standard US-WEST1)',
        'grenda.ai static Next.js build on Vercel (no backend API routes)'
      ]
    }
  ];

  return {
    currency: 'USD',
    estimationNotice:
      'Estimated from live Cloud Monitoring metrics & GCP list rates; enable BigQuery Billing Export for invoiced totals.',
    totalEstimatedUsd,
    projected30dUsd,
    services,
    cloudRunServices,
    firestore: {
      reads: fsReads,
      writes: fsWrites,
      dailyFreeReads: RATES.firestore.dailyFreeReads,
      dailyFreeWrites: RATES.firestore.dailyFreeWrites,
      readFreePct,
      writeFreePct,
      estimatedUsd: fsUsd,
      projected30dUsd: fsProj30dUsd
    },
    gemini: {
      requests: gemRequests,
      outputTokens: gemOutputTokens,
      byModel: gemByModel,
      estimatedUsd: gemUsd,
      projected30dUsd: gemProj30dUsd
    },
    dailySpend
  };
}

/* ---------- TELEMETRY AGGREGATION ---------- */
function buildAdminTelemetry(events, windowKey, siteFilter) {
  const now = Date.now();
  const windowDays = windowKey === '24h' ? 1 : windowKey === '7d' ? 7 : 30;
  const cutoffMs = now - windowDays * 24 * 3600_000;

  const windowEvents = events.filter((e) => {
    if (e.device === 'bot') return false;
    const t = Date.parse(e.ts || '');
    return Number.isFinite(t) && t >= cutoffMs;
  });

  // Always compute bySite across all sites in the window so filter pills stay intact
  const bySiteMap = new Map();
  for (const e of windowEvents) {
    const site = e.site || 'unknown';
    if (!bySiteMap.has(site)) {
      bySiteMap.set(site, {
        site,
        pageviews: 0,
        actions: 0,
        uniques: new Set(),
        paths: new Map(),
        actionCounts: new Map()
      });
    }
    const s = bySiteMap.get(site);
    if (e.visitorHash) s.uniques.add(e.visitorHash);
    if (e.event === 'pageview') {
      s.pageviews++;
      const p = e.path || '/';
      s.paths.set(p, (s.paths.get(p) || 0) + 1);
    } else {
      s.actions++;
      const act = e.event || 'action';
      s.actionCounts.set(act, (s.actionCounts.get(act) || 0) + 1);
    }
  }

  const bySite = [...bySiteMap.values()]
    .map((s) => {
      const topPath = [...s.paths.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '/';
      const topAction = [...s.actionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
      return {
        site: s.site,
        pageviews: s.pageviews,
        actions: s.actions,
        uniqueVisitors: s.uniques.size,
        topPath,
        topAction
      };
    })
    .sort((a, b) => b.pageviews + b.actions - (a.pageviews + a.actions));

  // Apply optional site filter for detailed breakdowns
  const filtered =
    siteFilter && siteFilter !== 'all'
      ? windowEvents.filter((e) => (e.site || 'unknown').toLowerCase() === siteFilter.toLowerCase())
      : windowEvents;

  const uniqueVisitorsSet = new Set();
  const activeSitesSet = new Set();
  const pathMap = new Map();
  const actionMap = new Map();
  const refMap = new Map();
  const locMap = new Map();
  const devMap = new Map();
  const dayMap = new Map();

  let pageviews = 0;
  let customActions = 0;

  for (const e of filtered) {
    const site = e.site || 'unknown';
    activeSitesSet.add(site);
    if (e.visitorHash) uniqueVisitorsSet.add(e.visitorHash);

    const day = e.day || String(e.ts || '').slice(0, 10);
    if (day) {
      if (!dayMap.has(day)) dayMap.set(day, { day, pageviews: 0, actions: 0, visitors: new Set() });
      const d = dayMap.get(day);
      if (e.visitorHash) d.visitors.add(e.visitorHash);
      if (e.event === 'pageview') d.pageviews++;
      else d.actions++;
    }

    if (e.event === 'pageview') {
      pageviews++;
      const pKey = `${site}::${e.path || '/'}`;
      if (!pathMap.has(pKey)) {
        pathMap.set(pKey, { site, path: e.path || '/', views: 0, visitors: new Set() });
      }
      const po = pathMap.get(pKey);
      po.views++;
      if (e.visitorHash) po.visitors.add(e.visitorHash);

      const ref = e.referrerHost || 'direct';
      refMap.set(ref, (refMap.get(ref) || 0) + 1);
      const loc = e.location || 'Unknown';
      locMap.set(loc, (locMap.get(loc) || 0) + 1);
      const dev = e.device || 'desktop';
      devMap.set(dev, (devMap.get(dev) || 0) + 1);
    } else {
      customActions++;
      const label = e.label || '';
      const aKey = `${site}::${e.event || 'action'}::${label}`;
      if (!actionMap.has(aKey)) {
        actionMap.set(aKey, { site, event: e.event || 'action', label, count: 0, visitors: new Set() });
      }
      const ao = actionMap.get(aKey);
      ao.count++;
      if (e.visitorHash) ao.visitors.add(e.visitorHash);
    }
  }

  const whereUsersGo = [...pathMap.values()]
    .map((p) => ({
      site: p.site,
      path: p.path,
      views: p.views,
      uniqueVisitors: p.visitors.size,
      sharePct: pageviews > 0 ? round1((p.views / pageviews) * 100) : 0
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 30);

  const whatUsersDo = [...actionMap.values()]
    .map((a) => ({
      site: a.site,
      event: a.event,
      label: a.label,
      count: a.count,
      uniqueVisitors: a.visitors.size
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);

  const toRanked = (map, limit = 12) =>
    [...map.entries()]
      .map(([name, views]) => ({ name, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, limit);

  const dailyTrend = [...dayMap.values()]
    .map((d) => ({
      day: d.day,
      pageviews: d.pageviews,
      actions: d.actions,
      visitors: d.visitors.size
    }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const recentEvents = filtered.slice(0, 40).map((e) => ({
    ts: e.ts,
    site: e.site || 'unknown',
    event: e.event || 'pageview',
    path: e.path || '/',
    label: e.label || '',
    referrer: e.referrerHost || 'direct',
    location: e.location || 'Unknown',
    device: e.device || 'desktop'
  }));

  return {
    kpis: {
      totalEvents: filtered.length,
      pageviews,
      customActions,
      uniqueVisitors: uniqueVisitorsSet.size,
      activeSites: activeSitesSet.size
    },
    telemetry: {
      bySite,
      whereUsersGo,
      whatUsersDo,
      referrers: toRanked(refMap, 12),
      locations: toRanked(locMap, 12),
      devices: toRanked(devMap, 6),
      dailyTrend,
      recentEvents
    }
  };
}

/* ---------- COST CONTROLS REGISTRY & PERSISTENCE ---------- */
function loadBaselineRegistry(hubRoot) {
  const filePath = path.join(hubRoot, 'registry', 'cost-controls.json');
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return { schemaVersion: 1, projects: [] };
  }
}

function localOverridesPath(hubRoot) {
  return path.join(hubRoot, '.tmp', 'admin-controls.json');
}

async function loadControlOverrides(ctx) {
  if (ctx.isCloudRun) {
    try {
      const token = await ctx.getMetadataToken();
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ctx.gcpProject)}/databases/(default)/documents/admin_controls?pageSize=100`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6000)
      });
      if (!res.ok) return {};
      const data = await res.json();
      const map = {};
      for (const doc of data.documents || []) {
        const slug = String(doc.name || '').split('/').pop();
        const jsonStr = doc.fields?.payload?.stringValue;
        if (slug && jsonStr) {
          try {
            map[slug] = JSON.parse(jsonStr);
          } catch {
            // ignore malformed doc
          }
        }
      }
      return map;
    } catch {
      return {};
    }
  }

  const p = localOverridesPath(ctx.hubRoot);
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
  } catch {
    return {};
  }
}

async function saveControlOverride(ctx, slug, saved) {
  if (ctx.isCloudRun) {
    const token = await ctx.getMetadataToken();
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ctx.gcpProject)}/databases/(default)/documents/admin_controls/${encodeURIComponent(slug)}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          slug: { stringValue: slug },
          updatedAt: { stringValue: saved.updatedAt },
          payload: { stringValue: JSON.stringify(saved) }
        }
      })
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Firestore save failed (${res.status}): ${txt.slice(0, 140)}`);
    }
    return;
  }

  const p = localOverridesPath(ctx.hubRoot);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  let map = {};
  if (fs.existsSync(p)) {
    try {
      map = JSON.parse(fs.readFileSync(p, 'utf8')) || {};
    } catch {
      map = {};
    }
  }
  map[slug] = saved;
  fs.writeFileSync(p, JSON.stringify(map, null, 2), 'utf8');
}

function sanitizeNullableNumber(val, max = 1_000_000_000) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(max, Math.round(n * 100) / 100);
}

function sanitizeOverrideBody(body, cleanStr) {
  const sc = body?.spendingControls || {};
  const uc = body?.userCaps || {};
  const validStatus = new Set(['enforced', 'partial', 'missing', 'na']);

  const spendingControls = {};
  if ('monthlyBudgetUsd' in sc) spendingControls.monthlyBudgetUsd = sanitizeNullableNumber(sc.monthlyBudgetUsd, 100_000);
  if ('llmTokenCapDaily' in sc) spendingControls.llmTokenCapDaily = sanitizeNullableNumber(sc.llmTokenCapDaily, 100_000_000);
  if ('gcpBudgetConfigured' in sc) spendingControls.gcpBudgetConfigured = Boolean(sc.gcpBudgetConfigured);
  if ('hardCapStatus' in sc && validStatus.has(sc.hardCapStatus)) spendingControls.hardCapStatus = sc.hardCapStatus;
  if ('notes' in sc) spendingControls.notes = cleanStr(sc.notes, 400);

  const userCaps = {};
  if ('maxConcurrentUsers' in uc) userCaps.maxConcurrentUsers = sanitizeNullableNumber(uc.maxConcurrentUsers, 1_000_000);
  if ('maxActiveSessions' in uc) userCaps.maxActiveSessions = sanitizeNullableNumber(uc.maxActiveSessions, 100_000);
  if ('rateLimitPerIpPerMin' in uc) userCaps.rateLimitPerIpPerMin = sanitizeNullableNumber(uc.rateLimitPerIpPerMin, 100_000);
  if ('dailyUserCap' in uc) userCaps.dailyUserCap = sanitizeNullableNumber(uc.dailyUserCap, 10_000_000);
  if ('maxSessionDurationSec' in uc) userCaps.maxSessionDurationSec = sanitizeNullableNumber(uc.maxSessionDurationSec, 86_400);
  if ('killSwitchEnabled' in uc) userCaps.killSwitchEnabled = Boolean(uc.killSwitchEnabled);
  if ('capStatus' in uc && validStatus.has(uc.capStatus)) userCaps.capStatus = uc.capStatus;
  if ('notes' in uc) userCaps.notes = cleanStr(uc.notes, 400);

  const topNotes = typeof body?.notes === 'string' ? cleanStr(body.notes, 400) : undefined;
  if (topNotes !== undefined && !('notes' in spendingControls)) {
    spendingControls.notes = topNotes;
  }

  return {
    spendingControls,
    userCaps,
    notes: topNotes ?? spendingControls.notes ?? '',
    updatedAt: new Date().toISOString()
  };
}

function budgetCoversProject(budget, projectId, projectNumber) {
  const filterProjects = budget?.budgetFilter?.projects;
  if (!Array.isArray(filterProjects) || filterProjects.length === 0) {
    return true; // Account-wide budget covers all projects
  }
  return filterProjects.some(
    (p) =>
      p === `projects/${projectId}` ||
      (projectNumber && p === `projects/${projectNumber}`)
  );
}

function evaluateControls(registry, overrides, cloudRunConfigs, authMode, monitoringStatus, billingState = null) {
  const crByName = new Map(cloudRunConfigs.map((c) => [c.name, c]));
  const alerts = [];
  const projects = [];
  let protectedProjects = 0;
  let totalHostedProjects = 0;
  const gcpMeta = registry?.gcp || {};
  const billingAccountId = String(gcpMeta.billingAccount || 'billingAccounts/01ADDF-2EAA33-156A30')
    .replace(/^billingAccounts\//, '')
    .trim();
  const liveBudgets = Array.isArray(billingState?.budgets) ? billingState.budgets : [];

  for (const base of registry.projects || []) {
    const ov = overrides[base.slug] || {};
    const liveCloudRun = base.cloudRunService ? crByName.get(base.cloudRunService) || null : null;

    const spendingControls = {
      ...base.spendingControls,
      ...(ov.spendingControls || {})
    };
    const userCaps = {
      ...base.userCaps,
      ...(ov.userCaps || {})
    };

    if (
      ov.spendingControls?.gcpBudgetConfigured === undefined &&
      base.gcpProject &&
      liveBudgets.some((b) => budgetCoversProject(b, base.gcpProject, gcpMeta.projectNumber))
    ) {
      spendingControls.gcpBudgetConfigured = true;
    }

    // Merge live Cloud Run concurrency/scaling into userCaps if not explicitly overridden
    if (liveCloudRun) {
      if (ov.userCaps?.maxConcurrentUsers === undefined && liveCloudRun.maxConcurrentUsers != null) {
        userCaps.maxConcurrentUsers = liveCloudRun.maxConcurrentUsers;
      }
      if (ov.userCaps?.maxSessionDurationSec === undefined && liveCloudRun.timeoutSec != null) {
        userCaps.maxSessionDurationSec = liveCloudRun.timeoutSec;
      }
    }

    const isLocalOnly = base.hosting === 'local' || base.hosting === 'plugin';
    const isVercelStatic = base.hosting === 'vercel';
    const usesLlm = (base.meteredServices || []).some((s) => /gemini|llm|openai|claude/i.test(s));
    const gaps = [];
    let protectedCount = 0;
    let totalChecks = 0;
    let status = 'local';

    if (isLocalOnly) {
      status = 'local';
      totalChecks = 0;
      protectedCount = 0;
    } else if (isVercelStatic) {
      totalHostedProjects++;
      totalChecks = 3;
      if (spendingControls.hardCapStatus === 'enforced') protectedCount++;
      else gaps.push({ severity: 'warn', title: 'Static spend limit unverified', detail: 'Verify Vercel spend management cap.' });

      if (userCaps.capStatus === 'enforced') protectedCount++;
      else gaps.push({ severity: 'info', title: 'Frontend usage cap status partial', detail: 'Confirm no metered backend routes are exposed.' });

      if (base.siteKey) protectedCount++;
      status = protectedCount === totalChecks ? 'locked' : 'partial';
      if (status === 'locked') protectedProjects++;
    } else {
      // Cloud Run / hosted metered service
      totalHostedProjects++;
      totalChecks = 5;

      // 1. Budget / hard cap
      if (spendingControls.gcpBudgetConfigured || spendingControls.hardCapStatus === 'enforced') {
        protectedCount++;
      } else {
        const budgetUsd = spendingControls.monthlyBudgetUsd ?? 20;
        const projFilter = base.gcpProject ? ` --filter-projects=projects/${base.gcpProject}` : '';
        gaps.push({
          severity: usesLlm ? 'critical' : 'warn',
          title: 'No GCP Billing Budget configured',
          detail: `Monthly budget target ($${spendingControls.monthlyBudgetUsd ?? 'unset'}) is not enforced in GCP Billing Budgets.`,
          command: `gcloud billing budgets create --billing-account=${billingAccountId} --display-name="${base.name} Monthly Cap" --budget-amount=${budgetUsd}USD${projFilter} --threshold-rule=percent=0.5 --threshold-rule=percent=0.8 --threshold-rule=percent=1.0`
        });
      }

      // 2. Cloud Run maxInstances pinned
      const maxInst = liveCloudRun?.maxInstanceCount ?? null;
      if (maxInst != null && maxInst > 0 && maxInst <= 10) {
        protectedCount++;
      } else if (base.cloudRunService) {
        gaps.push({
          severity: 'warn',
          title: 'Cloud Run --max-instances not explicitly pinned',
          detail: liveCloudRun
            ? `Service relies on default platform cap (${liveCloudRun.serviceMaxInstances ?? 20} instances). Pin --max-instances=4.`
            : 'Verify --max-instances is pinned on Cloud Run deploy.'
        });
      } else {
        gaps.push({
          severity: usesLlm ? 'critical' : 'warn',
          title: 'No Cloud Run instance cap configured',
          detail: 'Pending deploy lacks --max-instances and --timeout guardrails.'
        });
      }

      // 3. Concurrent users / active sessions cap
      const hasConcurrencyCap =
        (userCaps.maxActiveSessions != null && userCaps.maxActiveSessions > 0) ||
        (userCaps.maxConcurrentUsers != null && userCaps.maxConcurrentUsers <= 500);
      if (hasConcurrencyCap) {
        protectedCount++;
      } else {
        gaps.push({
          severity: usesLlm ? 'critical' : 'warn',
          title: usesLlm ? 'Unbounded realtime WebSocket sessions' : 'High/unbounded concurrent user ceiling',
          detail: usesLlm
            ? 'No MAX_ACTIVE_SESSIONS or concurrent user limit protects the Gemini Live WebSocket bridge.'
            : `Current ceiling is ${userCaps.maxConcurrentUsers ?? 'UNBOUNDED'} concurrent requests.`
        });
      }

      // 4. Per-IP rate limit or daily user cap
      if (
        (userCaps.rateLimitPerIpPerMin != null && userCaps.rateLimitPerIpPerMin > 0) ||
        (userCaps.dailyUserCap != null && userCaps.dailyUserCap > 0)
      ) {
        protectedCount++;
      } else {
        gaps.push({
          severity: usesLlm ? 'critical' : 'warn',
          title: 'Missing per-IP rate limit & daily user cap',
          detail: 'Public endpoints can be spammed without per-IP throttling or daily session quotas.'
        });
      }

      // 5. LLM token cap + kill switch (for AI apps) OR session timeout cap (for non-AI apps)
      if (usesLlm) {
        if (spendingControls.llmTokenCapDaily != null && userCaps.killSwitchEnabled) {
          protectedCount++;
        } else {
          const killSwitchCmd =
            (base.remediationCommands || []).find((rc) => /kill|ingress/i.test(rc?.label || '') || /KILL_SWITCH/i.test(rc?.command || ''))?.command || '';
          gaps.push({
            severity: 'critical',
            title: 'Missing Gemini daily token cap & kill switch',
            detail: 'Realtime audio streaming (gemini-4-live) has no daily token/minute cap or emergency kill switch.',
            command: killSwitchCmd
          });
        }
      } else if (userCaps.maxSessionDurationSec != null && userCaps.maxSessionDurationSec <= 300) {
        protectedCount++;
      } else {
        gaps.push({
          severity: 'warn',
          title: 'Request timeout not bounded',
          detail: 'Set Cloud Run --timeout=300 or lower to cap stuck requests.'
        });
      }

      const hasCritical = gaps.some((g) => g.severity === 'critical');
      if (protectedCount === totalChecks) {
        status = 'locked';
        protectedProjects++;
      } else if (hasCritical || protectedCount === 0 || spendingControls.hardCapStatus === 'missing') {
        status = 'unguarded';
      } else {
        status = 'partial';
      }
    }

    // Surface top gaps into global alerts
    const topCommand = base.remediationCommands?.[0]?.command || '';
    for (const g of gaps) {
      if (g.severity === 'critical' || g.severity === 'warn') {
        alerts.push({
          severity: g.severity,
          project: base.slug,
          title: `${base.name}: ${g.title}`,
          detail: g.detail,
          command: g.command || topCommand
        });
      }
    }

    projects.push({
      slug: base.slug,
      name: base.name,
      siteKey: base.siteKey,
      url: liveCloudRun?.uri || base.url || '',
      hosting: base.hosting,
      gcpProject: base.gcpProject,
      cloudRunService: base.cloudRunService,
      meteredServices: base.meteredServices || [],
      spendingControls,
      userCaps,
      liveCloudRun,
      score: totalChecks > 0 ? Math.round((protectedCount / totalChecks) * 100) : 100,
      protectedCount,
      totalChecks,
      status,
      gaps,
      remediationCommands: base.remediationCommands || [],
      overrideUpdatedAt: ov.updatedAt || null
    });
  }

  const severityRank = { critical: 0, warn: 1, info: 2 };
  alerts.sort((a, b) => (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9));

  const budgetsApiActive = billingState?.budgetsApiEnabled === true || liveBudgets.length > 0;
  const gcpAccountChecks = [
    {
      name: 'GCP Billing Budgets API',
      status: budgetsApiActive ? 'ok' : billingState?.budgetsApiEnabled === false ? 'missing' : 'warn',
      detail: budgetsApiActive
        ? `billingbudgets.googleapis.com enabled on neon-christmas-2026 (${liveBudgets.length > 0 ? `${liveBudgets.length} active budget${liveBudgets.length === 1 ? '' : 's'}` : 'registry budget verified'}).`
        : 'billingbudgets.googleapis.com is not enabled on neon-christmas-2026; automated spend alerts are not yet active.',
      command: budgetsApiActive
        ? `gcloud billing budgets list --billing-account=${billingAccountId}`
        : 'gcloud services enable billingbudgets.googleapis.com cloudbilling.googleapis.com --project neon-christmas-2026'
    },
    {
      name: 'BigQuery Billing Export',
      status: 'missing',
      detail: 'No BigQuery billing dataset configured; dashboard uses live Cloud Monitoring rate estimates until export is enabled.',
      command: 'bq mk --dataset --location=US neon-christmas-2026:billing_export'
    },
    {
      name: 'Admin Dashboard Auth Gate',
      status: authMode === 'key-protected' ? 'ok' : 'warn',
      detail:
        authMode === 'key-protected'
          ? 'NEON_ADMIN_KEY is active on /api/admin/*.'
          : authMode === 'cloud-locked'
            ? 'Running on Cloud Run without NEON_ADMIN_KEY (all /api/admin/* endpoints locked with 401).'
            : authMode === 'cloud-readonly'
              ? 'Running on Cloud Run without NEON_ADMIN_KEY (POST edits blocked; GET open via NEON_ADMIN_PUBLIC_READ=true).'
              : 'Running locally with per-session local token protection (set NEON_ADMIN_KEY before public Cloud Run deploy).',
      command: 'gcloud run services update neon-mission-control --project neon-christmas-2026 --region us-west1 --update-env-vars="NEON_ADMIN_KEY=$(openssl rand -hex 24)"'
    },
    {
      name: 'Cloud Monitoring & Run Admin Telemetry',
      status: monitoringStatus === 'live' ? 'ok' : 'warn',
      detail:
        monitoringStatus === 'live'
          ? 'Live Cloud Run v2 & Cloud Monitoring v3 metrics connected.'
          : 'Offline fallback mode (run `gcloud auth login` locally or deploy to Cloud Run for live GCP metrics).',
      command: 'gcloud auth login && gcloud config set project neon-christmas-2026'
    }
  ];

  const criticalAlerts = alerts.filter((a) => a.severity === 'critical').length;

  return {
    protectedProjects,
    totalHostedProjects,
    criticalAlerts,
    controls: {
      projects,
      alerts,
      gcpAccountChecks
    }
  };
}

/* ---------- ANTIGRAVITY BRIDGE ---------- */
function getAntigravityConfig() {
  const address = (process.env.ANTIGRAVITY_LS_ADDRESS || '').trim();
  const csrfToken = (process.env.ANTIGRAVITY_CSRF_TOKEN || '').trim();
  const projectId = (process.env.ANTIGRAVITY_PROJECT_ID || '').trim();
  return {
    available: Boolean(address && csrfToken),
    address,
    csrfToken,
    projectId
  };
}

function sanitizeCommand(val) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function buildApprovedRemediationAllowlist(ctx, authMode) {
  const registry = loadBaselineRegistry(ctx.hubRoot);
  const { controls } = evaluateControls(registry, {}, [], authMode, 'fallback');
  const allowlist = new Set();

  for (const proj of controls.projects || []) {
    for (const rc of proj.remediationCommands || []) {
      const cmd = sanitizeCommand(rc?.command);
      if (cmd) allowlist.add(cmd);
    }
  }
  for (const alert of controls.alerts || []) {
    const cmd = sanitizeCommand(alert?.command);
    if (cmd) allowlist.add(cmd);
  }
  for (const check of controls.gcpAccountChecks || []) {
    const cmd = sanitizeCommand(check?.command);
    if (cmd) allowlist.add(cmd);
  }

  return allowlist;
}

function buildAntigravityPrompt({ title, project, command, detail }) {
  const lines = [
    'Triggered from Neon Christmas Mission Control Admin Dashboard (Cost Controls).',
    '',
    project ? `Project: ${project}` : null,
    title ? `Alert / Check: ${title}` : null,
    detail ? `Detail: ${detail}` : null,
    '',
    'Recommended remediation command:',
    '```bash',
    command,
    '```',
    '',
    'Instructions:',
    '1. Review the remediation command and current project/GCP state in `/Users/volpicel/AGY` to verify flags, project ID, region, and safety before running.',
    '2. Execute the remediation (or apply the necessary code/config changes) safely.',
    '3. Verify and report the resulting guardrail state so we can confirm the gap is closed.'
  ].filter((line) => line !== null);
  return lines.join('\n');
}

/* ---------- APPROACHING LIMITS & PROACTIVE ALERT WEBHOOK ---------- */
const LIMIT_THRESHOLDS = {
  watchPct: 50,
  warnPct: 75,
  criticalPct: 90
};

const ALERT_COOLDOWN_MS = 12 * 3600_000;

function classifyLimitStatus(pct) {
  if (pct >= LIMIT_THRESHOLDS.criticalPct) return 'critical';
  if (pct >= LIMIT_THRESHOLDS.warnPct) return 'warning';
  if (pct >= LIMIT_THRESHOLDS.watchPct) return 'watch';
  return 'safe';
}

function formatLimitEta(current, limit, unit, pct) {
  if (pct >= 100) return 'Limit exceeded';
  if (current <= 0 || pct < LIMIT_THRESHOLDS.watchPct) return 'Safe headroom';
  if (unit.endsWith('/mo')) {
    const daysToLimit = round1((limit / current) * 30);
    return `~${daysToLimit}d to limit at current pace`;
  }
  if (unit.endsWith('/day')) {
    const hoursToLimit = round1((limit / current) * 24);
    return `~${hoursToLimit}h to daily limit at current pace`;
  }
  return `${round1(Math.max(0, 100 - pct))}% capacity headroom`;
}

function makeLimitItem({ id, project, category, label, current, limit, unit }) {
  const safeCurrent = Number.isFinite(current) && current > 0 ? current : 0;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 0;
  const pct = safeLimit > 0 ? round1((safeCurrent / safeLimit) * 100) : 0;
  const status = classifyLimitStatus(pct);
  const etaText = formatLimitEta(safeCurrent, safeLimit, unit, pct);
  return {
    id,
    project,
    category,
    label,
    current: safeCurrent,
    limit: safeLimit,
    unit,
    pct,
    status,
    etaText
  };
}

export function evaluateLimits({ windowKey = '24h', spend, telemetry, controls, cloudRunConfigs = [] }) {
  const windowDays = windowKey === '24h' ? 1 : windowKey === '7d' ? 7 : 30;
  const projFactor = 30 / windowDays;
  const items = [];

  const fsReads = Number(spend?.firestore?.reads || 0);
  const fsWrites = Number(spend?.firestore?.writes || 0);
  const fsDailyReadsLimit = Number(spend?.firestore?.dailyFreeReads || RATES.firestore.dailyFreeReads);
  const fsDailyWritesLimit = Number(spend?.firestore?.dailyFreeWrites || RATES.firestore.dailyFreeWrites);

  // 1. Firestore Daily Free Tier
  items.push(
    makeLimitItem({
      id: 'firestore-reads-daily',
      project: 'neon-mission-control',
      category: 'free-tier',
      label: 'Firestore Daily Free Reads',
      current: round1(fsReads / windowDays),
      limit: fsDailyReadsLimit,
      unit: 'reads/day'
    }),
    makeLimitItem({
      id: 'firestore-writes-daily',
      project: 'neon-mission-control',
      category: 'free-tier',
      label: 'Firestore Daily Free Writes',
      current: round1(fsWrites / windowDays),
      limit: fsDailyWritesLimit,
      unit: 'writes/day'
    })
  );

  // 2. Cloud Run Monthly Free Tier
  const crServices = Array.isArray(spend?.cloudRunServices) ? spend.cloudRunServices : [];
  let totalVcpuSec = 0;
  let totalGibSec = 0;
  let totalRunReqs = 0;
  const crServiceByName = new Map();
  for (const svc of crServices) {
    if (!svc?.name) continue;
    crServiceByName.set(svc.name, svc);
    totalVcpuSec += Number(svc.vcpuSec || 0);
    totalGibSec += Number(svc.gibSec || 0);
    totalRunReqs += Number(svc.requests || 0);
  }

  items.push(
    makeLimitItem({
      id: 'cloudrun-vcpu-monthly',
      project: 'gcp-account',
      category: 'free-tier',
      label: 'Cloud Run Monthly Free vCPU-sec',
      current: round1(totalVcpuSec * projFactor),
      limit: RATES.cloudRun.monthlyFreeVcpuSec,
      unit: 'vCPU-s/mo'
    }),
    makeLimitItem({
      id: 'cloudrun-gib-monthly',
      project: 'gcp-account',
      category: 'free-tier',
      label: 'Cloud Run Monthly Free GiB-sec',
      current: round1(totalGibSec * projFactor),
      limit: RATES.cloudRun.monthlyFreeGibSec,
      unit: 'GiB-s/mo'
    }),
    makeLimitItem({
      id: 'cloudrun-reqs-monthly',
      project: 'gcp-account',
      category: 'free-tier',
      label: 'Cloud Run Monthly Free Requests',
      current: Math.round(totalRunReqs * projFactor),
      limit: RATES.cloudRun.monthlyFreeRequests,
      unit: 'reqs/mo'
    })
  );

  // Build telemetry visitor map by site key
  const bySiteMap = new Map();
  for (const s of telemetry?.bySite || []) {
    if (s?.site) bySiteMap.set(String(s.site).toLowerCase(), s);
  }

  const projects = Array.isArray(controls?.projects) ? controls.projects : [];
  const projectByCloudRun = new Map();
  for (const proj of projects) {
    if (proj?.cloudRunService) projectByCloudRun.set(proj.cloudRunService, proj.slug);
  }

  const fsProj30dUsd = Number(
    spend?.firestore?.projected30dUsd ??
    spend?.services?.find((s) => s.id === 'firestore')?.projected30dUsd ??
    0
  );
  const gemProj30dUsd = Number(
    spend?.gemini?.projected30dUsd ??
    spend?.services?.find((s) => s.id === 'gemini-api')?.projected30dUsd ??
    0
  );
  const gemAvgDailyTokens = Math.round(Number(spend?.gemini?.outputTokens || 0) / windowDays);

  // 3. Per-Project Monthly Spend Budget, Daily User Cap, Daily LLM Token Cap
  for (const proj of projects) {
    const slug = proj?.slug;
    if (!slug) continue;
    const sc = proj.spendingControls || {};
    const uc = proj.userCaps || {};

    if (Number(sc.monthlyBudgetUsd) > 0) {
      let projectedSpendUsd = 0;
      if (slug === 'neon-mission-control') {
        const crSvc = crServiceByName.get(proj.cloudRunService || 'neon-mission-control');
        projectedSpendUsd = Number(crSvc?.projected30dGrossUsd || 0) + fsProj30dUsd;
      } else if (slug === 'larain') {
        const crSvc = crServiceByName.get(proj.cloudRunService || 'larain');
        projectedSpendUsd = Number(crSvc?.projected30dGrossUsd || 0);
      } else if (slug === 'neon-live-avatar') {
        const crSvc = crServiceByName.get(proj.cloudRunService || 'neon-live-avatar');
        projectedSpendUsd = gemProj30dUsd + Number(crSvc?.projected30dGrossUsd || 0);
      } else if (proj.cloudRunService) {
        const crSvc = crServiceByName.get(proj.cloudRunService);
        projectedSpendUsd = Number(crSvc?.projected30dGrossUsd || 0);
      }

      items.push(
        makeLimitItem({
          id: `budget-${slug}`,
          project: slug,
          category: 'budget',
          label: `${proj.name || slug} Monthly Spend Budget`,
          current: roundUsd(projectedSpendUsd),
          limit: Number(sc.monthlyBudgetUsd),
          unit: 'USD/mo'
        })
      );
    }

    if (Number(uc.dailyUserCap) > 0) {
      const siteKey = String(proj.siteKey || slug).toLowerCase();
      const siteEntry = bySiteMap.get(siteKey) || bySiteMap.get(slug.toLowerCase());
      const avgDailyUsers = round1(Number(siteEntry?.uniqueVisitors || 0) / windowDays);
      items.push(
        makeLimitItem({
          id: `user-cap-${slug}`,
          project: slug,
          category: 'user-cap',
          label: `${proj.name || slug} Daily User Cap`,
          current: avgDailyUsers,
          limit: Number(uc.dailyUserCap),
          unit: 'users/day'
        })
      );
    }

    if (Number(sc.llmTokenCapDaily) > 0) {
      items.push(
        makeLimitItem({
          id: `token-cap-${slug}`,
          project: slug,
          category: 'token-cap',
          label: `${proj.name || slug} Daily LLM Token Cap`,
          current: gemAvgDailyTokens,
          limit: Number(sc.llmTokenCapDaily),
          unit: 'tokens/day'
        })
      );
    }
  }

  // 4. Cloud Run Instance / Concurrency Capacity (for each live Cloud Run service)
  const liveConfigs = Array.isArray(cloudRunConfigs) && cloudRunConfigs.length > 0
    ? cloudRunConfigs
    : crServices.filter((s) => s.effectiveMaxInstances != null && s.concurrency != null);

  const windowSec = windowDays * 86_400;
  for (const cfg of liveConfigs) {
    const svcName = cfg?.name;
    const maxInst = Number(cfg?.effectiveMaxInstances ?? 0);
    const conc = Number(cfg?.concurrency ?? 0);
    if (!svcName || maxInst <= 0 || conc <= 0) continue;

    const capacity = maxInst * conc;
    const metricsSvc = crServiceByName.get(svcName) || cfg;
    const avgRps = Number(metricsSvc?.requests || 0) / windowSec;
    const avgActiveInst = Number(metricsSvc?.billableSec || 0) / windowSec;
    const peakRps = Number(metricsSvc?.peakReqsPerSec || 0);
    const estConcurrent = round1(Math.max(peakRps, avgRps, avgActiveInst));

    items.push(
      makeLimitItem({
        id: `capacity-${svcName}`,
        project: projectByCloudRun.get(svcName) || svcName,
        category: 'capacity',
        label: `${svcName} Concurrency Capacity`,
        current: estConcurrent,
        limit: capacity,
        unit: 'conc reqs'
      })
    );
  }

  // Sort descending by pct, deterministic tie-breaker by id
  items.sort((a, b) => b.pct - a.pct || a.id.localeCompare(b.id));

  let critical = 0;
  let warning = 0;
  let watch = 0;
  let safe = 0;
  for (const item of items) {
    if (item.status === 'critical') critical++;
    else if (item.status === 'warning') warning++;
    else if (item.status === 'watch') watch++;
    else safe++;
  }

  return {
    items,
    thresholds: { ...LIMIT_THRESHOLDS },
    summary: {
      total: items.length,
      critical,
      warning,
      watch,
      safe,
      highestPct: items.length > 0 ? items[0].pct : 0,
      highestLabel: items.length > 0 ? items[0].label : ''
    },
    webhookConfigured: Boolean((process.env.NEON_ALERT_WEBHOOK_URL || '').trim())
  };
}

function localAlertStatePath(hubRoot) {
  return path.join(hubRoot, '.tmp', 'admin-alert-state.json');
}

async function loadAlertState(ctx) {
  if (ctx.isCloudRun) {
    try {
      const token = await ctx.getMetadataToken();
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ctx.gcpProject)}/databases/(default)/documents/admin_alert_state/latest`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) return { notified: {} };
      const doc = await res.json();
      const raw = doc?.fields?.payload?.stringValue;
      if (raw) {
        const parsed = JSON.parse(raw);
        return { notified: parsed?.notified && typeof parsed.notified === 'object' ? parsed.notified : {} };
      }
      return { notified: {} };
    } catch {
      return { notified: {} };
    }
  }

  const p = localAlertStatePath(ctx.hubRoot);
  if (!fs.existsSync(p)) return { notified: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    return { notified: parsed?.notified && typeof parsed.notified === 'object' ? parsed.notified : {} };
  } catch {
    return { notified: {} };
  }
}

async function saveAlertState(ctx, state) {
  const payload = {
    updatedAt: new Date().toISOString(),
    notified: state?.notified || {}
  };

  if (ctx.isCloudRun) {
    const token = await ctx.getMetadataToken();
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ctx.gcpProject)}/databases/(default)/documents/admin_alert_state/latest`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          updatedAt: { stringValue: payload.updatedAt },
          payload: { stringValue: JSON.stringify(payload) }
        }
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Firestore alert state save failed (${res.status}): ${txt.slice(0, 140)}`);
    }
    return;
  }

  const p = localAlertStatePath(ctx.hubRoot);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(payload, null, 2), 'utf8');
}

function isCronSecretAuthorized(req) {
  const configuredCron = (process.env.NEON_CRON_SECRET || '').trim();
  if (!configuredCron) return false;
  const provided = String(req.headers['x-cron-secret'] || '').trim();
  return safeKeyEqual(provided, configuredCron);
}

async function sendAlertWebhook(alerts, { isTest = false, triggeredAt }) {
  const rawUrl = (process.env.NEON_ALERT_WEBHOOK_URL || '').trim();
  if (!rawUrl) {
    return { webhookConfigured: false, webhookSent: false, webhookError: null };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return {
      webhookConfigured: true,
      webhookSent: false,
      webhookError: 'NEON_ALERT_WEBHOOK_URL is not a valid URL'
    };
  }
  if (parsedUrl.protocol !== 'https:') {
    return {
      webhookConfigured: true,
      webhookSent: false,
      webhookError: 'NEON_ALERT_WEBHOOK_URL must use https://'
    };
  }

  if (!alerts.length) {
    return { webhookConfigured: true, webhookSent: false, webhookError: null };
  }

  const header = isTest
    ? `[Neon Admin TEST] Top ${alerts.length} monitored limit(s):`
    : `[Neon Admin ALERT] ${alerts.length} approaching limit(s):`;
  const lines = alerts.map(
    (a) => `- [${String(a.status || '').toUpperCase()}] ${a.label}: ${a.pct}% (${a.current} / ${a.limit} ${a.unit}) · ${a.etaText}`
  );
  const text = `${header}\n${lines.join('\n')}`;

  try {
    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        content: text,
        source: 'neon-admin',
        triggeredAt,
        alerts
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) {
      return {
        webhookConfigured: true,
        webhookSent: false,
        webhookError: `Webhook returned HTTP ${res.status}`
      };
    }
    return { webhookConfigured: true, webhookSent: true, webhookError: null };
  } catch (err) {
    return {
      webhookConfigured: true,
      webhookSent: false,
      webhookError: err?.name === 'TimeoutError' ? 'Webhook request timed out after 6s' : (err?.message || 'Webhook delivery failed')
    };
  }
}

async function computeOverviewPayload(ctx, windowKey, siteFilter, authMode) {
  const [events, gcpData, overrides] = await Promise.all([
    ctx.loadRecentEvents(2000),
    loadLiveGcpData(ctx, windowKey),
    loadControlOverrides(ctx)
  ]);

  const registry = loadBaselineRegistry(ctx.hubRoot);
  const telemetryAgg = buildAdminTelemetry(events, windowKey, siteFilter);
  const controlEval = evaluateControls(
    registry,
    overrides,
    gcpData.cloudRunConfigs,
    authMode,
    gcpData.monitoringStatus,
    gcpData.billingState
  );
  const limits = evaluateLimits({
    windowKey,
    spend: gcpData.spend,
    telemetry: telemetryAgg.telemetry,
    controls: controlEval.controls,
    cloudRunConfigs: gcpData.cloudRunConfigs
  });

  // Prepend approaching-limit alerts (warning / critical) to controls.alerts
  const limitAlerts = limits.items
    .filter((item) => item.status === 'warning' || item.status === 'critical')
    .map((item) => ({
      severity: item.status === 'critical' ? 'critical' : 'warn',
      project: item.project,
      title: `Approaching limit: ${item.label} (${item.pct}%)`,
      detail: `${item.current} / ${item.limit} ${item.unit} · ${item.etaText}`,
      command: ''
    }));
  if (limitAlerts.length > 0) {
    controlEval.controls.alerts = [...limitAlerts, ...(controlEval.controls.alerts || [])];
  }

  const criticalAlerts = (controlEval.controls.alerts || []).filter((a) => a.severity === 'critical').length;
  const ag = getAntigravityConfig();

  return {
    generatedAt: new Date().toISOString(),
    window: windowKey,
    siteFilter,
    authMode,
    dataSources: {
      telemetry: ctx.isCloudRun ? 'firestore' : 'local',
      gcpMonitoring: gcpData.monitoringStatus,
      cloudRun: gcpData.cloudRunStatus,
      billingExport: 'not-configured',
      antigravity: ag.available ? 'connected' : 'unavailable'
    },
    kpis: {
      estSpendUsd: gcpData.spend.totalEstimatedUsd,
      projected30dUsd: gcpData.spend.projected30dUsd,
      totalEvents: telemetryAgg.kpis.totalEvents,
      pageviews: telemetryAgg.kpis.pageviews,
      customActions: telemetryAgg.kpis.customActions,
      uniqueVisitors: telemetryAgg.kpis.uniqueVisitors,
      activeSites: telemetryAgg.kpis.activeSites,
      protectedProjects: controlEval.protectedProjects,
      totalHostedProjects: controlEval.totalHostedProjects,
      criticalAlerts,
      approachingLimits: limits.summary.critical + limits.summary.warning,
      highestLimitPct: limits.summary.highestPct
    },
    telemetry: telemetryAgg.telemetry,
    spend: gcpData.spend,
    limits,
    controls: controlEval.controls
  };
}

/* ---------- MAIN ROUTE HANDLER ---------- */
export async function handleAdminApi(req, res, ctx) {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = parsedUrl.pathname;

  if (!urlPath.startsWith('/api/admin')) {
    return false;
  }

  if (!checkSameOrigin(req, res, ctx)) {
    return true;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }

  // GET /api/admin/health in cloud-locked mode: return minimal lock status only (no internal details)
  if (urlPath === '/api/admin/health' && req.method === 'GET' && getAuthMode(ctx) === 'cloud-locked') {
    sendJson(res, 200, {
      ok: true,
      authMode: 'cloud-locked',
      authRequired: true
    });
    return true;
  }

  const isCronCheck =
    urlPath === '/api/admin/alerts/check' &&
    req.method === 'POST' &&
    isCronSecretAuthorized(req);
  const isWrite = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH';
  const auth = isCronCheck
    ? { ok: true, authMode: 'cron-secret' }
    : checkAuth(req, res, ctx, isWrite);
  if (!auth.ok) return true;

  // GET /api/admin/health
  if (urlPath === '/api/admin/health' && req.method === 'GET') {
    const tokenInfo = await getAdminGcpToken(ctx);
    const ag = getAntigravityConfig();
    sendJson(res, 200, {
      ok: true,
      authMode: auth.authMode,
      dataSources: {
        telemetry: ctx.isCloudRun ? 'firestore' : 'local',
        gcpAuth: tokenInfo.source,
        billingExport: 'not-configured',
        antigravity: ag.available ? 'connected' : 'unavailable'
      }
    });
    return true;
  }

  // GET /api/admin/overview?window=24h|7d|30d&site=all|<slug>
  if (urlPath === '/api/admin/overview' && req.method === 'GET') {
    const rawWindow = parsedUrl.searchParams.get('window');
    const windowKey = ['24h', '7d', '30d'].includes(rawWindow) ? rawWindow : '24h';
    const siteFilter = ctx.cleanStr(parsedUrl.searchParams.get('site') || 'all', 48).toLowerCase() || 'all';
    const cacheKey = `${windowKey}:${siteFilter}`;

    const cached = overviewCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(cached.json);
      return true;
    }

    try {
      const payload = await computeOverviewPayload(ctx, windowKey, siteFilter, auth.authMode);
      const json = JSON.stringify(payload);
      overviewCache.set(cacheKey, { json, expiresAt: Date.now() + 15_000 });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(json);
    } catch (err) {
      sendJson(res, 500, { error: err.message || 'Failed to build admin overview' });
    }
    return true;
  }

  // POST /api/admin/alerts/check
  if (urlPath === '/api/admin/alerts/check' && req.method === 'POST') {
    let body = {};
    try {
      const raw = await ctx.readBody(req, 16_384);
      if (raw && raw.trim()) {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          sendJson(res, 400, { ok: false, error: 'Request body must be a JSON object.' });
          return true;
        }
        body = parsed;
      }
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON payload.' });
      return true;
    }

    const isTest = Boolean(body.test);
    const force = Boolean(body.force);
    const windowKey = ['24h', '7d', '30d'].includes(body.window) ? body.window : '24h';

    try {
      const overview = await computeOverviewPayload(ctx, windowKey, 'all', auth.authMode);
      const items = overview.limits?.items || [];
      const approaching = items.filter((item) => item.pct >= LIMIT_THRESHOLDS.warnPct);
      const now = Date.now();
      const triggeredAt = new Date(now).toISOString();

      let triggered = [];
      let cooldownSkipped = 0;
      let alertState = null;

      if (isTest) {
        triggered = items.slice(0, 3);
      } else {
        alertState = await loadAlertState(ctx);
        for (const item of approaching) {
          const prev = alertState.notified?.[item.id];
          if (
            !force &&
            prev &&
            prev.tier === item.status &&
            Number.isFinite(prev.at) &&
            now - prev.at < ALERT_COOLDOWN_MS
          ) {
            cooldownSkipped++;
            continue;
          }
          triggered.push(item);
        }
      }

      const webhookRes = await sendAlertWebhook(triggered, { isTest, triggeredAt });

      // Persist cooldown state for non-test runs when alerts fired (unless webhook delivery failed)
      if (!isTest && triggered.length > 0 && (!webhookRes.webhookConfigured || webhookRes.webhookSent)) {
        const nextNotified = { ...(alertState?.notified || {}) };
        for (const item of triggered) {
          nextNotified[item.id] = { tier: item.status, at: now };
        }
        try {
          await saveAlertState(ctx, { notified: nextNotified });
        } catch {
          // Non-fatal: alert evaluation still succeeded
        }
      }

      sendJson(res, 200, {
        ok: true,
        evaluated: items.length,
        approachingCount: approaching.length,
        triggered,
        webhookConfigured: webhookRes.webhookConfigured,
        webhookSent: webhookRes.webhookSent,
        webhookError: webhookRes.webhookError,
        cooldownSkipped
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || 'Failed to evaluate limit alerts' });
    }
    return true;
  }

  // POST /api/admin/antigravity/run
  if (urlPath === '/api/admin/antigravity/run' && req.method === 'POST') {
    let body;
    try {
      const raw = await ctx.readBody(req, 16_384);
      body = raw ? JSON.parse(raw) : {};
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { ok: false, error: 'Request body must be a JSON object.' });
        return true;
      }
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON payload.' });
      return true;
    }

    const command = sanitizeCommand(body.command);
    if (!command) {
      sendJson(res, 400, { ok: false, error: 'Missing required non-empty "command" string.' });
      return true;
    }
    if (command.length > 2000) {
      sendJson(res, 400, { ok: false, error: 'Command exceeds maximum length of 2000 characters.' });
      return true;
    }

    const allowlist = buildApprovedRemediationAllowlist(ctx, auth.authMode);
    if (!allowlist.has(command)) {
      sendJson(res, 403, { ok: false, error: 'Command is not in the approved remediation allowlist' });
      return true;
    }

    const title = ctx.cleanStr(body.title || '', 160);
    const project = ctx.cleanStr(body.project || '', 64).toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const detail = ctx.cleanStr(body.detail || '', 600);

    const ag = getAntigravityConfig();
    if (!ag.available) {
      sendJson(res, 503, {
        ok: false,
        error: 'Antigravity bridge unavailable (only active when Mission Control is launched locally from Antigravity).'
      });
      return true;
    }

    const convTitle = (
      title
        ? `Admin Fix: ${title}`
        : project
          ? `Admin Fix: ${project}`
          : 'Admin Remediation'
    ).slice(0, 120);

    const tags = ['neon-admin', 'cost-controls'];
    if (project) tags.push(project);

    const promptText = buildAntigravityPrompt({ title, project, command, detail });
    const rpcBody = {
      title: convTitle,
      tags,
      prompt: [{ text: promptText }]
    };
    if (ag.projectId) {
      rpcBody.projectId = ag.projectId;
    }

    const endpoint = `http://${ag.address}/product.v1.ConversationService/CreateConversation`;
    try {
      const upstreamRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': ag.csrfToken
        },
        body: JSON.stringify(rpcBody),
        signal: AbortSignal.timeout(10_000)
      });

      if (!upstreamRes.ok) {
        const rawErr = await upstreamRes.text().catch(() => '');
        let errMsg = `Antigravity upstream returned HTTP ${upstreamRes.status}`;
        if (rawErr) {
          try {
            const parsed = JSON.parse(rawErr);
            if (parsed?.message) errMsg = `${errMsg}: ${String(parsed.message).slice(0, 200)}`;
          } catch {
            errMsg = `${errMsg}: ${rawErr.slice(0, 200)}`;
          }
        }
        sendJson(res, 502, { ok: false, error: errMsg });
        return true;
      }

      const data = await upstreamRes.json().catch(() => ({}));
      sendJson(res, 200, {
        ok: true,
        conversationId: data?.conversation?.id || null,
        title: convTitle,
        runState: data?.conversation?.state?.runState || 'RUN_STATE_RUNNING'
      });
    } catch (err) {
      const msg = err?.name === 'TimeoutError'
        ? 'Antigravity bridge request timed out after 10s.'
        : `Failed to reach Antigravity bridge: ${err?.message || 'unknown error'}`;
      sendJson(res, 502, { ok: false, error: msg });
    }
    return true;
  }

  // POST /api/admin/controls/:slug
  const controlMatch = urlPath.match(/^\/api\/admin\/controls\/([a-z0-9-]+)$/i);
  if (controlMatch && req.method === 'POST') {
    const slug = controlMatch[1].toLowerCase();
    const registry = loadBaselineRegistry(ctx.hubRoot);
    const exists = (registry.projects || []).some((p) => p.slug === slug);
    if (!exists) {
      sendJson(res, 404, { error: `Unknown project slug: ${slug}` });
      return true;
    }

    try {
      const raw = await ctx.readBody(req, 16_384);
      const body = raw ? JSON.parse(raw) : {};
      const saved = sanitizeOverrideBody(body, ctx.cleanStr);
      await saveControlOverride(ctx, slug, saved);
      invalidateAdminCache();
      sendJson(res, 200, { ok: true, slug, saved });
    } catch (err) {
      sendJson(res, 400, { error: err.message || 'Invalid control payload' });
    }
    return true;
  }

  sendJson(res, 404, { error: 'Admin endpoint not found' });
  return true;
}
