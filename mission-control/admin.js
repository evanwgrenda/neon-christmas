(() => {
  'use strict';

  const STORAGE_KEY = 'neon_admin_key';
  const localToken = (document.querySelector('meta[name="neon-local-token"]')?.content || '').trim();

  const state = {
    window: '24h',
    site: 'all',
    tab: 'overview',
    data: null,
    allSites: [],
    loading: false,
    drawerSlug: null,
    saving: false,
    checkingAlerts: false,
  };

  const els = {
    windowToggle: document.getElementById('windowToggle'),
    refreshBtn: document.getElementById('refreshBtn'),
    lastUpdated: document.getElementById('lastUpdated'),
    healthPills: document.getElementById('healthPills'),
    authKeyBtn: document.getElementById('authKeyBtn'),
    errorBanner: document.getElementById('errorBanner'),
    kpiStrip: document.getElementById('kpiStrip'),
    controlsAlertBadge: document.getElementById('controlsAlertBadge'),
    activeSiteIndicator: document.getElementById('activeSiteIndicator'),
    viewOverview: document.getElementById('view-overview'),
    viewUsage: document.getElementById('view-usage'),
    viewSpend: document.getElementById('view-spend'),
    viewControls: document.getElementById('view-controls'),
    footerMeta: document.getElementById('footerMeta'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    controlDrawer: document.getElementById('controlDrawer'),
    drawerEyebrow: document.getElementById('drawerEyebrow'),
    drawerTitle: document.getElementById('drawerTitle'),
    drawerBody: document.getElementById('drawerBody'),
    drawerCloseBtn: document.getElementById('drawerCloseBtn'),
    authModal: document.getElementById('authModal'),
    authModalTitle: document.getElementById('authModalTitle'),
    authModalCopy: document.querySelector('#authModal .modal-copy'),
    authForm: document.getElementById('authForm'),
    authKeyLabel: document.querySelector('#authForm label[for="adminKeyInput"]'),
    adminKeyInput: document.getElementById('adminKeyInput'),
    authSubmitBtn: document.querySelector('#authForm button[type="submit"]'),
    authError: document.getElementById('authError'),
    authClearBtn: document.getElementById('authClearBtn'),
    authCancelBtn: document.getElementById('authCancelBtn'),
    toast: document.getElementById('toast'),
  };

  /* ---------- Utilities ---------- */

  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : '';
  }

  function fmtInt(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '0';
    return Math.round(num).toLocaleString('en-US');
  }

  function fmtUsd(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '$0.00';
    if (num > 0 && num < 0.01) return `$${num.toFixed(4)}`;
    return `$${num.toFixed(2)}`;
  }

  function fmtPct(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '0%';
    if (num > 0 && num < 0.1) return '<0.1%';
    if (num < 10) return `${num.toFixed(1)}%`;
    return `${Math.round(num)}%`;
  }

  function fmtLimitPct(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return '0%';
    if (num < 0.1) return '<0.1%';
    if (num < 100) return `${num.toFixed(1)}%`;
    return `${Math.round(num)}%`;
  }

  function fmtLimitValue(val, unit) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '0';
    const u = String(unit || '').toLowerCase();
    if (u.startsWith('usd')) return fmtUsd(num);
    if (num > 0 && num < 10 && !Number.isInteger(num)) return num.toFixed(1);
    return fmtInt(num);
  }

  function limitCategoryLabel(category) {
    const c = String(category || '').toLowerCase();
    if (c === 'free-tier') return 'FREE TIER';
    if (c === 'budget') return 'BUDGET';
    if (c === 'user-cap') return 'USER CAP';
    if (c === 'token-cap') return 'TOKEN CAP';
    if (c === 'capacity') return 'CAPACITY';
    return c ? c.toUpperCase() : 'LIMIT';
  }

  function limitStatusBadgeHtml(status) {
    const s = String(status || 'safe').toLowerCase();
    if (s === 'critical') return '<span class="badge badge-limit-critical">🔥 CRITICAL</span>';
    if (s === 'warning') return '<span class="badge badge-limit-warning">⚠ APPROACHING</span>';
    if (s === 'watch') return '<span class="badge badge-limit-watch">◐ WATCH</span>';
    return '<span class="badge badge-limit-safe">✦ SAFE</span>';
  }

  function fmtTimeShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function fmtRelativeTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  }

  function track(event, label) {
    try {
      window.neonTrack?.(event, label);
    } catch (_) {
      // ignore telemetry errors
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2600);
  }

  async function copyText(text, label) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`✦ Copied ${label || 'command'} to clipboard`);
      track('admin_copy_command', label || 'remediation');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(`✦ Copied ${label || 'command'} to clipboard`);
        track('admin_copy_command', label || 'remediation');
      } catch (err) {
        showToast('Unable to copy automatically');
      }
      document.body.removeChild(ta);
    }
  }

  function getStoredKey() {
    try {
      return sessionStorage.getItem(STORAGE_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setStoredKey(key) {
    try {
      if (key) sessionStorage.setItem(STORAGE_KEY, key);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // ignore storage errors
    }
  }

  function authHeaders(extra = {}) {
    const headers = { ...extra };
    const key = getStoredKey();
    if (key) headers.Authorization = `Bearer ${key}`;
    if (localToken) headers['X-Neon-Local-Token'] = localToken;
    return headers;
  }

  function statusBadgeHtml(status) {
    const s = String(status || 'local').toLowerCase();
    if (s === 'locked' || s === 'enforced' || s === 'ok') {
      return '<span class="badge badge-locked">✦ LOCKED</span>';
    }
    if (s === 'partial' || s === 'warn') {
      return '<span class="badge badge-partial">◐ PARTIAL</span>';
    }
    if (s === 'unguarded' || s === 'missing' || s === 'critical') {
      return '<span class="badge badge-unguarded">⚠ UNGUARDED</span>';
    }
    return '<span class="badge badge-local">✧ LOCAL</span>';
  }

  function severityBadgeHtml(severity) {
    const s = String(severity || 'info').toLowerCase();
    if (s === 'critical') return '<span class="badge badge-critical">⚠ CRITICAL</span>';
    if (s === 'warn' || s === 'warning') return '<span class="badge badge-warn">◐ WARN</span>';
    return '<span class="badge badge-info">✧ INFO</span>';
  }

  function normalizeBreakdownItem(item) {
    if (!item || typeof item !== 'object') return { name: 'Unknown', count: 0 };
    const name =
      item.name ??
      item.label ??
      item.host ??
      item.referrer ??
      item.referrerHost ??
      item.location ??
      item.country ??
      item.device ??
      item.key ??
      'Unknown';
    const count = Number(item.count ?? item.views ?? item.events ?? item.value ?? 0);
    return { name: String(name || 'Unknown'), count: Number.isFinite(count) ? count : 0 };
  }

  /* ---------- API Layer ---------- */

  async function fetchOverview() {
    state.loading = true;
    els.refreshBtn.classList.add('loading');
    els.refreshBtn.disabled = true;
    hideError();

    if (!state.data) {
      renderLoadingSkeletons();
    }

    const qs = new URLSearchParams({
      window: state.window,
      site: state.site,
    });

    try {
      const res = await fetch(`/api/admin/overview?${qs.toString()}`, {
        headers: authHeaders({ Accept: 'application/json' }),
        cache: 'no-store',
      });

      let body = null;
      try {
        body = await res.json();
      } catch (_) {
        body = null;
      }

      if (res.status === 401 && (body?.authRequired || body?.authMode === 'cloud-locked')) {
        if (body?.authMode === 'cloud-locked') {
          renderCloudLockedShell();
          openAuthModal('', { cloudLocked: true, message: body?.error });
          return;
        }
        openAuthModal(getStoredKey() ? 'Invalid admin key. Please try again.' : '');
        return;
      }

      if (!res.ok) {
        throw new Error(body?.error || `Server returned HTTP ${res.status}`);
      }

      state.data = body;

      // Remember full list of sites when viewing "all" so filter pills stay visible while filtered
      const sites = Array.isArray(body?.telemetry?.bySite) ? body.telemetry.bySite : [];
      if (state.site === 'all' || state.allSites.length === 0) {
        state.allSites = sites.map((s) => s.site).filter(Boolean);
      } else {
        for (const s of sites) {
          if (s.site && !state.allSites.includes(s.site)) state.allSites.push(s.site);
        }
      }

      closeAuthModal();
      renderAll();
    } catch (err) {
      showError(`Failed to load admin overview: ${err.message || err}`);
    } finally {
      state.loading = false;
      els.refreshBtn.classList.remove('loading');
      els.refreshBtn.disabled = false;
    }
  }

  async function saveProjectControls(slug, payload) {
    state.saving = true;
    const submitBtn = document.getElementById('drawerSaveBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    try {
      const res = await fetch(`/api/admin/controls/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
        body: JSON.stringify(payload),
      });

      let body = null;
      try {
        body = await res.json();
      } catch (_) {
        body = null;
      }

      if (res.status === 401 && (body?.authRequired || body?.authMode === 'cloud-locked')) {
        if (body?.authMode === 'cloud-locked') {
          openAuthModal('', { cloudLocked: true, message: body?.error });
        } else {
          openAuthModal('Admin key required to save control overrides.');
        }
        return;
      }

      if (!res.ok) {
        throw new Error(body?.error || `Save failed (HTTP ${res.status})`);
      }

      track('admin_save_controls', slug);
      showToast(`✦ Saved guardrails for ${slug}`);
      await fetchOverview();
      if (state.drawerSlug === slug) {
        openDrawer(slug);
      }
    } catch (err) {
      showToast(`⚠ ${err.message || 'Failed to save controls'}`);
    } finally {
      state.saving = false;
      const btn = document.getElementById('drawerSaveBtn');
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Save Guardrails ✦';
      }
    }
  }

  function isAntigravityConnected() {
    return state.data?.dataSources?.antigravity === 'connected';
  }

  async function runInAntigravity(btn) {
    if (!btn || btn.disabled || btn.dataset.agSending === '1') return;

    if (!isAntigravityConnected()) {
      showToast('Run Mission Control locally from Antigravity to send commands directly');
      return;
    }

    const command = btn.dataset.agCmd || '';
    const title = btn.dataset.agTitle || 'Remediation command';
    const project = btn.dataset.agProject || '';
    const detail = btn.dataset.agDetail || '';

    if (!command.trim()) return;

    if (btn._agResetTimer) {
      clearTimeout(btn._agResetTimer);
      btn._agResetTimer = null;
    }

    const defaultLabel = '✦ Run in Antigravity';
    const defaultTitle = 'Send this remediation command directly to a new Antigravity conversation';

    btn.dataset.agSending = '1';
    btn.disabled = true;
    btn.classList.remove('is-sent');
    btn.classList.add('is-sending');
    btn.textContent = 'Sending…';

    let succeeded = false;
    try {
      const res = await fetch('/api/admin/antigravity/run', {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
        body: JSON.stringify({ title, project, command, detail }),
      });

      let body = null;
      try {
        body = await res.json();
      } catch (_) {
        body = null;
      }

      if (res.status === 401) {
        if (body?.authMode === 'cloud-locked') {
          openAuthModal('', { cloudLocked: true, message: body?.error });
        } else {
          openAuthModal(body?.error || 'Admin key required to run commands in Antigravity.');
        }
        return;
      }

      if (!res.ok || !body?.ok) {
        throw new Error(body?.error || `Antigravity bridge returned HTTP ${res.status}`);
      }

      succeeded = true;
      const respTitle = body.title || title;
      const convId = body.conversationId ? String(body.conversationId) : '';
      const shortId = convId ? convId.slice(0, 8) : '';

      btn.classList.remove('is-sending');
      btn.classList.add('is-sent');
      btn.textContent = '✦ Sent to Antigravity';
      btn.title = shortId ? `Sent to Antigravity (${shortId})` : 'Sent to Antigravity';

      showToast(`✦ Prompt sent to Antigravity (${respTitle})`);
      track('run_in_antigravity', project || title);

      btn._agResetTimer = setTimeout(() => {
        btn.classList.remove('is-sent');
        btn.textContent = defaultLabel;
        btn.title = defaultTitle;
        btn.disabled = !isAntigravityConnected();
        btn._agResetTimer = null;
      }, 4500);
    } catch (err) {
      showToast(`⚠ ${err.message || 'Failed to send command to Antigravity'}`);
    } finally {
      delete btn.dataset.agSending;
      btn.classList.remove('is-sending');
      if (!succeeded) {
        btn.textContent = defaultLabel;
        btn.title = isAntigravityConnected()
          ? defaultTitle
          : 'Run Mission Control locally from Antigravity to send commands directly';
        btn.disabled = !isAntigravityConnected();
      }
    }
  }

  function isWriteDisabled() {
    const mode = state.data?.authMode;
    return mode === 'cloud-locked' || mode === 'cloud-readonly';
  }

  async function checkLimitAlerts(btn, options = {}) {
    if (state.checkingAlerts || isWriteDisabled()) return;

    const isTest = Boolean(options.test);
    track('check_limit_alerts', isTest ? 'test' : 'manual');
    state.checkingAlerts = true;

    const buttons = document.querySelectorAll('[data-check-alerts]');
    buttons.forEach((b) => {
      b.disabled = true;
    });
    const origText = btn ? btn.textContent : '';
    if (btn) btn.textContent = isTest ? 'Sending Test…' : 'Checking…';

    try {
      const res = await fetch('/api/admin/alerts/check', {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
        body: JSON.stringify(isTest ? { test: true } : {}),
      });

      let body = null;
      try {
        body = await res.json();
      } catch (_) {
        body = null;
      }

      if (res.status === 401 && (body?.authRequired || body?.authMode === 'cloud-locked')) {
        if (body?.authMode === 'cloud-locked') {
          openAuthModal('', { cloudLocked: true, message: body?.error });
        } else {
          openAuthModal('Admin key required to run alert checks.');
        }
        return;
      }

      if (!res.ok || !body?.ok) {
        throw new Error(body?.error || `Alert check failed (HTTP ${res.status})`);
      }

      const evaluated = Number(body.evaluated || 0);
      const approaching = Number(body.approachingCount || 0);
      const skipped = Number(body.cooldownSkipped || 0);

      if (body.webhookError) {
        showToast(`⚠ Checked ${fmtInt(evaluated)} limits — webhook error: ${body.webhookError}`);
      } else if (isTest) {
        if (body.webhookSent) {
          showToast(`✦ Test alert sent to webhook (${fmtInt(evaluated)} limits evaluated)`);
        } else if (!body.webhookConfigured) {
          showToast(`✦ Evaluated ${fmtInt(evaluated)} limits (dashboard-only — no webhook configured)`);
        } else {
          showToast(`✦ Evaluated ${fmtInt(evaluated)} limits — test completed`);
        }
      } else if (approaching > 0) {
        if (body.webhookSent) {
          showToast(`⚠ ${fmtInt(approaching)} approaching limit${approaching === 1 ? '' : 's'} — webhook notified`);
        } else if (skipped > 0) {
          showToast(`◐ ${fmtInt(approaching)} approaching limit${approaching === 1 ? '' : 's'} (cooldown active, already notified)`);
        } else if (!body.webhookConfigured) {
          showToast(`⚠ ${fmtInt(approaching)} approaching limit${approaching === 1 ? '' : 's'} (dashboard-only mode)`);
        } else {
          showToast(`⚠ ${fmtInt(approaching)} approaching limit${approaching === 1 ? '' : 's'} across ${fmtInt(evaluated)} checked`);
        }
      } else {
        showToast(`✦ All clear: ${fmtInt(evaluated)} limits checked — 0 approaching (≥75%)`);
      }
    } catch (err) {
      showToast(`⚠ ${err.message || 'Failed to check alerts'}`);
    } finally {
      state.checkingAlerts = false;
      const disabled = isWriteDisabled();
      document.querySelectorAll('[data-check-alerts]').forEach((b) => {
        b.disabled = disabled;
      });
      if (btn && origText) btn.textContent = origText;
    }
  }

  /* ---------- Renderers ---------- */

  function showError(msg) {
    els.errorBanner.innerHTML = `
      <span>⚠ ${esc(msg)}</span>
      <button type="button" class="btn btn-xs btn-ghost" data-action="retry-fetch">Retry ↻</button>
    `;
    els.errorBanner.classList.remove('hidden');
  }

  function hideError() {
    els.errorBanner.classList.add('hidden');
    els.errorBanner.innerHTML = '';
  }

  function renderLoadingSkeletons() {
    const skel = `
      <div class="grid-2">
        <div class="skeleton-block"></div>
        <div class="skeleton-block"></div>
      </div>
      <div class="skeleton-block"></div>
    `;
    els.viewOverview.innerHTML = skel;
    els.viewUsage.innerHTML = skel;
    els.viewSpend.innerHTML = skel;
    els.viewControls.innerHTML = skel;
  }

  function renderAll() {
    if (!state.data) return;
    renderHeaderMeta();
    renderHealthBar();
    renderKpiStrip();
    renderOverviewTab();
    renderUsageTab();
    renderSpendTab();
    renderControlsTab();
  }

  function renderHeaderMeta() {
    const d = state.data;
    els.lastUpdated.textContent = fmtTimeShort(d.generatedAt);
    els.activeSiteIndicator.textContent =
      state.site === 'all' ? 'SCOPE: ALL PROJECTS' : `SCOPE: ${state.site.toUpperCase()}`;
    els.footerMeta.textContent = `WINDOW ${String(d.window || state.window).toUpperCase()} · AUTH ${String(d.authMode || 'local-token').toUpperCase()}`;
  }

  function getAuthDisplay(authMode) {
    if (authMode === 'key-protected') {
      return {
        dot: 'dot-amber',
        pillClass: 'health-pill-auth-lit',
        label: 'Key Protected',
        title: 'Admin endpoints protected by NEON_ADMIN_KEY',
      };
    }
    if (authMode === 'local-token') {
      return {
        dot: 'dot-amber',
        pillClass: 'health-pill-auth-lit',
        label: 'Local Token',
        title: 'Same-origin + local session token protection active',
      };
    }
    if (authMode === 'cloud-locked') {
      return {
        dot: 'dot-critical',
        pillClass: 'health-pill-auth-locked',
        label: 'Cloud Locked',
        title: 'NEON_ADMIN_KEY is not yet configured on Cloud Run — admin telemetry and gaps are locked',
      };
    }
    if (authMode === 'cloud-readonly') {
      return {
        dot: 'dot-warn',
        pillClass: '',
        label: 'Cloud Read-Only',
        title: 'Cloud read-only mode',
      };
    }
    if (authMode === 'local-open') {
      return {
        dot: 'dot-amber',
        pillClass: '',
        label: 'Local Open',
        title: 'Local development mode',
      };
    }
    return {
      dot: 'dot-amber',
      pillClass: '',
      label: authMode || 'Unknown',
      title: 'Admin endpoint write/read protection',
    };
  }

  function renderCloudLockedShell() {
    const auth = getAuthDisplay('cloud-locked');
    els.healthPills.innerHTML = `
      <span class="health-pill ${auth.pillClass}" title="${esc(auth.title)}">
        <span class="dot ${auth.dot}"></span>
        <span class="hp-key">Auth</span>
        <span>${esc(auth.label)}</span>
      </span>
    `;
    els.authKeyBtn.classList.remove('hidden');
    els.authKeyBtn.textContent = 'Cloud Locked';
    els.authKeyBtn.dataset.cloudLocked = '1';
    els.footerMeta.textContent = `WINDOW ${String(state.window).toUpperCase()} · AUTH CLOUD-LOCKED`;
    showError('NEON_ADMIN_KEY is not yet configured on Cloud Run. Admin telemetry and guardrail gaps are locked until NEON_ADMIN_KEY is set on the Cloud Run service.');
  }

  function renderHealthBar() {
    const ds = state.data.dataSources || {};
    const authMode = state.data.authMode || 'local-token';

    const telemetryLive = ds.telemetry === 'firestore';
    const monLive = ds.gcpMonitoring === 'live';
    const runLive = ds.cloudRun === 'live';
    const bqLive = ds.billingExport && ds.billingExport !== 'not-configured';
    const agConnected = ds.antigravity === 'connected';

    const auth = getAuthDisplay(authMode);

    els.healthPills.innerHTML = `
      <span class="health-pill" title="Telemetry storage backend">
        <span class="dot ${telemetryLive ? 'dot-ok' : 'dot-amber'}"></span>
        <span class="hp-key">Telemetry</span>
        <span>${esc(telemetryLive ? 'Firestore Live' : 'Local Store')}</span>
      </span>
      <span class="health-pill" title="GCP Cloud Monitoring v3 metrics">
        <span class="dot ${monLive ? 'dot-ok' : 'dot-warn'}"></span>
        <span class="hp-key">Monitoring</span>
        <span>${esc(monLive ? 'Live' : 'Fallback')}</span>
      </span>
      <span class="health-pill" title="GCP Cloud Run Admin v2 service configs">
        <span class="dot ${runLive ? 'dot-ok' : 'dot-warn'}"></span>
        <span class="hp-key">Cloud Run</span>
        <span>${esc(runLive ? 'Live' : 'Fallback')}</span>
      </span>
      <span class="health-pill" title="BigQuery Billing Export">
        <span class="dot ${bqLive ? 'dot-ok' : 'dot-muted'}"></span>
        <span class="hp-key">Billing Export</span>
        <span>${esc(bqLive ? 'Configured' : 'Est. Rates')}</span>
      </span>
      <span class="health-pill ${auth.pillClass}" title="${esc(auth.title)}">
        <span class="dot ${auth.dot}"></span>
        <span class="hp-key">Auth</span>
        <span>${esc(auth.label)}</span>
      </span>
      <span class="health-pill ${agConnected ? 'health-pill-ag-connected' : 'health-pill-muted'}" title="${esc(
        agConnected
          ? 'Antigravity local bridge connected — send remediation commands directly'
          : 'Run Mission Control locally from Antigravity to send commands directly'
      )}">
        <span class="dot ${agConnected ? 'dot-amber' : 'dot-muted'}"></span>
        <span class="hp-key">Antigravity</span>
        <span>${esc(agConnected ? 'Connected' : 'Local-Only')}</span>
      </span>
    `;

    delete els.authKeyBtn.dataset.cloudLocked;
    if (authMode === 'key-protected') {
      els.authKeyBtn.classList.remove('hidden');
      els.authKeyBtn.textContent = getStoredKey() ? 'Admin Key Active ✦' : 'Unlock Admin Key';
    } else if (authMode === 'cloud-locked') {
      els.authKeyBtn.classList.remove('hidden');
      els.authKeyBtn.textContent = 'Cloud Locked';
      els.authKeyBtn.dataset.cloudLocked = '1';
    } else {
      els.authKeyBtn.classList.add('hidden');
    }
  }

  function renderKpiStrip() {
    const k = state.data.kpis || {};
    const alerts = Array.isArray(state.data.controls?.alerts) ? state.data.controls.alerts : [];
    const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
    const warnCount = alerts.filter((a) => a.severity === 'warn' || a.severity === 'warning').length;
    const activeAlertCount = criticalCount + warnCount;

    const limitSummary = state.data.limits?.summary || {};
    const approachingLimits = Number(
      k.approachingLimits ?? (Number(limitSummary.critical || 0) + Number(limitSummary.warning || 0))
    );
    const highestLimitPct = Number(k.highestLimitPct ?? limitSummary.highestPct ?? 0);
    const limitCriticalCount = Number(limitSummary.critical || 0);
    const limitSubCls = limitCriticalCount > 0 ? 'is-critical' : approachingLimits > 0 ? 'is-warn' : '';
    const limitSubText =
      approachingLimits > 0
        ? `⚠ ${fmtInt(approachingLimits)} limit${approachingLimits === 1 ? '' : 's'} ≥75% · Peak ${fmtLimitPct(highestLimitPct)}`
        : `Peak limit: ${fmtLimitPct(highestLimitPct)}`;

    const protectedProjects = Number(k.protectedProjects || 0);
    const totalHosted = Number(k.totalHostedProjects || 0);
    const coveragePct = totalHosted > 0 ? Math.min(100, Math.round((protectedProjects / totalHosted) * 100)) : 0;

    if (activeAlertCount > 0) {
      els.controlsAlertBadge.textContent = String(activeAlertCount);
      els.controlsAlertBadge.classList.remove('hidden');
    } else {
      els.controlsAlertBadge.classList.add('hidden');
    }

    els.kpiStrip.innerHTML = `
      <div class="kpi-card clickable" data-jump-tab="spend" role="button" tabindex="0">
        <div class="kpi-label">
          <span>EST. SPEND (${esc(String(state.window).toUpperCase())})</span>
          <span>✦</span>
        </div>
        <div class="kpi-value neon-text">${esc(fmtUsd(k.estSpendUsd))}</div>
        <div class="kpi-sub">
          <span>30d run-rate <strong>${esc(fmtUsd(k.projected30dUsd))}</strong></span>
        </div>
      </div>

      <div class="kpi-card clickable" data-jump-tab="usage" role="button" tabindex="0">
        <div class="kpi-label">
          <span>TRAFFIC &amp; ACTIONS</span>
          <span>✧</span>
        </div>
        <div class="kpi-value">${esc(fmtInt(k.uniqueVisitors))} <span class="mono-dim">visitors</span></div>
        <div class="kpi-sub">
          <span><strong>${esc(fmtInt(k.pageviews))}</strong> views</span>
          <span>·</span>
          <span><strong>${esc(fmtInt(k.customActions))}</strong> actions</span>
        </div>
      </div>

      <div class="kpi-card clickable" data-jump-tab="controls" role="button" tabindex="0">
        <div class="kpi-label">
          <span>GUARDRAIL COVERAGE</span>
          <span>${esc(fmtPct(coveragePct))}</span>
        </div>
        <div class="kpi-value">${esc(fmtInt(protectedProjects))} / ${esc(fmtInt(totalHosted))} <span class="mono-dim">locked</span></div>
        <div class="meter-rail">
          <div class="meter-fill ${coveragePct < 50 ? 'warn' : ''}" style="width: ${coveragePct}%"></div>
        </div>
      </div>

      <div class="kpi-card clickable ${criticalCount > 0 || limitCriticalCount > 0 ? 'kpi-alert-hot' : ''}" data-action="scroll-alerts" role="button" tabindex="0">
        <div class="kpi-label">
          <span>ACTIVE ALERTS</span>
          <span>${criticalCount > 0 || limitCriticalCount > 0 ? '⚠' : '✦'}</span>
        </div>
        <div class="kpi-value">${esc(fmtInt(activeAlertCount))}</div>
        <div class="kpi-sub">
          <span><strong>${esc(fmtInt(criticalCount))}</strong> critical</span>
          <span>·</span>
          <span><strong>${esc(fmtInt(warnCount))}</strong> warn</span>
        </div>
        <div class="kpi-sub-limit ${limitSubCls}">${esc(limitSubText)}</div>
      </div>
    `;
  }

  /* ---------- TAB 1: OVERVIEW ---------- */

  function renderOverviewTab() {
    const alerts = Array.isArray(state.data.controls?.alerts) ? state.data.controls.alerts : [];
    const projects = Array.isArray(state.data.controls?.projects) ? state.data.controls.projects : [];
    const bySite = Array.isArray(state.data.telemetry?.bySite) ? state.data.telemetry.bySite : [];
    const services = Array.isArray(state.data.spend?.services) ? state.data.spend.services : [];
    const dailyTrend = Array.isArray(state.data.telemetry?.dailyTrend) ? state.data.telemetry.dailyTrend : [];

    const topAlerts = alerts.slice(0, 3);

    els.viewOverview.innerHTML = `
      ${renderLimitsPanel('overviewLimitsPanel')}

      ${
        topAlerts.length > 0
          ? `
        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">PRIORITY COST &amp; CAPACITY RISKS</div>
              <h2 class="section-title">Active Risk Alerts (${esc(fmtInt(alerts.length))})</h2>
            </div>
            <button type="button" class="btn btn-xs btn-ghost" data-jump-tab="controls">View All Controls →</button>
          </div>
          <div class="alerts-stack">
            ${topAlerts.map((a) => renderAlertCard(a)).join('')}
          </div>
        </section>
      `
          : ''
      }

      <div class="grid-2">
        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">FIRST-PARTY TELEMETRY</div>
              <h2 class="section-title">Traffic by Site</h2>
            </div>
            <button type="button" class="btn btn-xs btn-ghost" data-jump-tab="usage">Journeys →</button>
          </div>
          ${
            bySite.length === 0
              ? renderEmpty('No telemetry events captured in this window yet.')
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Site</th>
                    <th class="num">Views</th>
                    <th class="num">Actions</th>
                    <th class="num">Visitors</th>
                    <th>Top Path</th>
                  </tr>
                </thead>
                <tbody>
                  ${bySite
                    .map(
                      (s) => `
                    <tr>
                      <td><span class="badge badge-site">${esc(s.site)}</span></td>
                      <td class="num">${esc(fmtInt(s.pageviews))}</td>
                      <td class="num">${esc(fmtInt(s.actions))}</td>
                      <td class="num">${esc(fmtInt(s.uniqueVisitors))}</td>
                      <td class="mono">${esc(s.topPath || '/')}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
          ${renderDailyTrendChart(dailyTrend)}
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">GCP &amp; METERED SERVICES</div>
              <h2 class="section-title">Estimated Resource Burn</h2>
            </div>
            <button type="button" class="btn btn-xs btn-ghost" data-jump-tab="spend">Spend Details →</button>
          </div>
          ${
            services.length === 0
              ? renderEmpty('No metered service spend data available.')
              : `
            <div class="grid-2">
              ${services.slice(0, 4).map((svc) => renderServiceCard(svc)).join('')}
            </div>
          `
          }
        </section>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">GUARDRAILS SNAPSHOT</div>
            <h2 class="section-title">Project Cost &amp; User Cap Posture</h2>
          </div>
          <button type="button" class="btn btn-xs btn-primary" data-jump-tab="controls">Open Full Guardrails Matrix →</button>
        </div>
        ${
          projects.length === 0
            ? renderEmpty('No projects registered in cost-controls.json.')
            : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Hosting</th>
                  <th>Status</th>
                  <th class="num">Score</th>
                  <th>Max Concurrent</th>
                  <th>Monthly Cap</th>
                  <th class="num">Action</th>
                </tr>
              </thead>
              <tbody>
                ${projects
                  .map((p) => {
                    const maxConc = formatMaxConcurrent(p);
                    const budget = p.spendingControls?.monthlyBudgetUsd;
                    return `
                      <tr>
                        <td><strong>${esc(p.name || p.slug)}</strong></td>
                        <td><span class="badge badge-hosting">${esc(String(p.hosting || 'local').toUpperCase())}</span></td>
                        <td>${statusBadgeHtml(p.status)}</td>
                        <td class="num">${esc(p.protectedCount ?? 0)}/${esc(p.totalChecks ?? 0)}</td>
                        <td class="mono ${maxConc.cls}">${esc(maxConc.text)}</td>
                        <td class="mono">${budget != null ? esc(fmtUsd(budget)) : '—'}</td>
                        <td class="num">
                          <button type="button" class="btn btn-xs btn-ghost" data-inspect-slug="${esc(p.slug)}">Inspect / Edit</button>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </section>
    `;
  }

  /* ---------- TAB 2: USAGE & JOURNEYS ---------- */

  function renderUsageTab() {
    const t = state.data.telemetry || {};
    const whereUsersGo = Array.isArray(t.whereUsersGo) ? t.whereUsersGo : [];
    const whatUsersDo = Array.isArray(t.whatUsersDo) ? t.whatUsersDo : [];
    const referrers = (Array.isArray(t.referrers) ? t.referrers : []).map(normalizeBreakdownItem);
    const locations = (Array.isArray(t.locations) ? t.locations : []).map(normalizeBreakdownItem);
    const devices = (Array.isArray(t.devices) ? t.devices : []).map(normalizeBreakdownItem);
    const dailyTrend = Array.isArray(t.dailyTrend) ? t.dailyTrend : [];
    const recentEvents = Array.isArray(t.recentEvents) ? t.recentEvents : [];

    const maxActionCount = Math.max(1, ...whatUsersDo.map((a) => Number(a.count || 0)));

    els.viewUsage.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">SITE SCOPE FILTER</div>
            <h2 class="section-title">Where Users Go &amp; What They Do</h2>
            <p class="section-desc">Filter journeys, custom <code>neonTrack</code> interactions, and activity stream by project.</p>
          </div>
          <div class="filter-pills" id="siteFilterPills">
            <button type="button" class="filter-pill ${state.site === 'all' ? 'active' : ''}" data-site-filter="all">All Projects</button>
            ${state.allSites
              .map(
                (site) => `
              <button type="button" class="filter-pill ${state.site === site ? 'active' : ''}" data-site-filter="${esc(site)}">${esc(site)}</button>
            `
              )
              .join('')}
          </div>
        </div>
      </section>

      <div class="grid-2">
        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">TOP DESTINATIONS</div>
              <h2 class="section-title">Where Users Are Going</h2>
            </div>
            <span class="mono-dim">${esc(fmtInt(whereUsersGo.length))} paths</span>
          </div>
          ${
            whereUsersGo.length === 0
              ? renderEmpty('No pageviews recorded for this project and window yet.')
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Site / Path</th>
                    <th class="num">Views</th>
                    <th class="num">Visitors</th>
                    <th class="bar-cell">Share</th>
                  </tr>
                </thead>
                <tbody>
                  ${whereUsersGo
                    .map((row) => {
                      const pct = Math.max(0, Math.min(100, Number(row.sharePct || 0)));
                      return `
                        <tr>
                          <td>
                            <span class="badge badge-site">${esc(row.site || 'unknown')}</span>
                            <span class="mono" style="margin-left:6px;">${esc(row.path || '/')}</span>
                          </td>
                          <td class="num">${esc(fmtInt(row.views))}</td>
                          <td class="num">${esc(fmtInt(row.uniqueVisitors))}</td>
                          <td class="bar-cell">
                            <div class="kv-top">
                              <span class="mono-dim">${esc(fmtPct(pct))}</span>
                            </div>
                            <div class="inline-bar-track">
                              <div class="inline-bar-fill" style="width:${pct}%"></div>
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">CUSTOM NEONTRACK EVENTS</div>
              <h2 class="section-title">What Users Are Doing</h2>
            </div>
            <span class="mono-dim">${esc(fmtInt(whatUsersDo.length))} actions</span>
          </div>
          ${
            whatUsersDo.length === 0
              ? renderEmpty('No custom neonTrack interactions recorded in this window yet.')
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Site / Action</th>
                    <th>Label</th>
                    <th class="num">Count</th>
                    <th class="num">Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  ${whatUsersDo
                    .map((act) => {
                      const pct = Math.round((Number(act.count || 0) / maxActionCount) * 100);
                      return `
                        <tr>
                          <td>
                            <span class="badge badge-site">${esc(act.site || 'unknown')}</span>
                            <span class="mono" style="margin-left:6px;color:var(--neon-core);">${esc(act.event || 'action')}</span>
                            <div class="inline-bar-track" style="margin-top:6px;">
                              <div class="inline-bar-fill" style="width:${pct}%"></div>
                            </div>
                          </td>
                          <td class="mono-dim">${esc(act.label || '—')}</td>
                          <td class="num">${esc(fmtInt(act.count))}</td>
                          <td class="num">${esc(fmtInt(act.uniqueVisitors))}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">DAILY CADENCE</div>
            <h2 class="section-title">Pageviews, Actions &amp; Visitors Trend</h2>
          </div>
        </div>
        ${renderDailyTrendChart(dailyTrend)}
      </section>

      <div class="grid-3">
        <section class="panel">
          <div class="section-eyebrow">ACQUISITION</div>
          <h3 class="section-title">Referrers</h3>
          ${renderBreakdownList(referrers, 'No referrer data yet.')}
        </section>

        <section class="panel">
          <div class="section-eyebrow">GEOGRAPHY</div>
          <h3 class="section-title">Locations</h3>
          ${renderBreakdownList(locations, 'No location headers captured yet.')}
        </section>

        <section class="panel">
          <div class="section-eyebrow">CLIENTS</div>
          <h3 class="section-title">Devices</h3>
          ${renderBreakdownList(devices, 'No device breakdown yet.')}
        </section>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">LIVE STREAM (LATEST 40)</div>
            <h2 class="section-title">Recent Activity Stream</h2>
          </div>
          <span class="mono-dim">${esc(fmtInt(recentEvents.length))} events</span>
        </div>
        ${
          recentEvents.length === 0
            ? renderEmpty('No recent events in this window.')
            : `
          <div class="activity-stream">
            ${recentEvents
              .slice(0, 40)
              .map(
                (ev) => `
              <div class="activity-row">
                <span class="activity-time" title="${esc(ev.ts || '')}">${esc(fmtRelativeTime(ev.ts))}</span>
                <span class="badge badge-site">${esc(ev.site || 'unknown')}</span>
                <span class="mono" style="color:${ev.event === 'pageview' ? 'var(--text-muted)' : 'var(--neon-core)'};">${esc(ev.event || 'pageview')}</span>
                <span class="activity-detail" title="${esc(ev.label || ev.path || '')}">
                  ${esc(ev.path || '/')}${ev.label ? ` · ${esc(ev.label)}` : ''}
                </span>
                <span class="activity-meta">${esc(ev.device || 'desktop')}${ev.location && ev.location !== 'Unknown' ? ` · ${esc(ev.location)}` : ''}</span>
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </section>
    `;
  }

  /* ---------- TAB 3: SERVICE SPEND ---------- */

  function renderSpendTab() {
    const sp = state.data.spend || {};
    const services = Array.isArray(sp.services) ? sp.services : [];
    const cloudRun = Array.isArray(sp.cloudRunServices) ? sp.cloudRunServices : [];
    const fs = sp.firestore || {};
    const gemini = sp.gemini || {};
    const geminiModels = Array.isArray(gemini.byModel) ? gemini.byModel : [];
    const dailySpend = Array.isArray(sp.dailySpend) ? sp.dailySpend : [];

    const readFreePct = Math.max(0, Math.min(100, Number(fs.readFreePct || 0)));
    const writeFreePct = Math.max(0, Math.min(100, Number(fs.writeFreePct || 0)));

    els.viewSpend.innerHTML = `
      <div class="notice-banner">
        <span class="notice-icon">✦</span>
        <span>${esc(sp.estimationNotice || 'Estimated from live Cloud Monitoring metrics & GCP list rates; enable BigQuery Billing Export for invoiced totals.')}</span>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">METERED SERVICE BREAKDOWN</div>
            <h2 class="section-title">Window Est. ${esc(fmtUsd(sp.totalEstimatedUsd))} · 30d Run-Rate ${esc(fmtUsd(sp.projected30dUsd))}</h2>
          </div>
          <span class="mono-dim">${esc(sp.currency || 'USD')} · ${esc(String(state.window).toUpperCase())}</span>
        </div>
        ${
          services.length === 0
            ? renderEmpty('No metered services reported.')
            : `
          <div class="grid-4">
            ${services.map((svc) => renderServiceCard(svc)).join('')}
          </div>
        `
        }
      </section>

      <div class="grid-2">
        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">CLOUD RUN COMPUTE</div>
              <h2 class="section-title">Cloud Run Instances &amp; Requests</h2>
            </div>
            <span class="mono-dim">${esc(fmtInt(cloudRun.length))} services</span>
          </div>
          ${
            cloudRun.length === 0
              ? renderEmpty('No Cloud Run request/instance metrics returned for this window.')
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th class="num">Requests</th>
                    <th class="num">Billable Sec</th>
                    <th>Spec</th>
                    <th class="num">Est. USD</th>
                  </tr>
                </thead>
                <tbody>
                  ${cloudRun
                    .map((s) => {
                      const name = s.serviceName || s.service || s.name || 'unknown';
                      const reqs = s.requests ?? s.requestCount ?? 0;
                      const secs = s.billableSec ?? s.billableInstanceSeconds ?? s.billableSeconds ?? s.instanceSeconds ?? 0;
                      const spec = [s.cpu ? `${s.cpu} vCPU` : '', s.memory || ''].filter(Boolean).join(' / ') || '—';
                      return `
                        <tr>
                          <td class="mono" style="color:var(--neon-core);">${esc(name)}</td>
                          <td class="num">${esc(fmtInt(reqs))}</td>
                          <td class="num">${esc(fmtInt(secs))}s</td>
                          <td class="mono-dim">${esc(spec)}</td>
                          <td class="num">${esc(fmtUsd(s.grossUsd ?? s.estimatedUsd ?? s.estUsd ?? 0))}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">FIRESTORE DAILY QUOTA HEADROOM</div>
              <h2 class="section-title">Firestore Free-Tier Meter</h2>
            </div>
            <span class="mono" style="color:var(--neon-core);">${esc(fmtUsd(fs.estimatedUsd || 0))}</span>
          </div>
          <div class="kv-list">
            <div class="kv-row">
              <div class="kv-top">
                <span class="kv-name">Document Reads (Free tier: ${esc(fmtInt(fs.dailyFreeReads || 50000))}/day)</span>
                <span class="kv-val">${esc(fmtInt(fs.reads || 0))} (${esc(fmtPct(readFreePct))})</span>
              </div>
              <div class="meter-rail">
                <div class="meter-fill ${readFreePct > 85 ? 'critical' : readFreePct > 60 ? 'warn' : ''}" style="width:${readFreePct}%"></div>
              </div>
            </div>

            <div class="kv-row">
              <div class="kv-top">
                <span class="kv-name">Document Writes (Free tier: ${esc(fmtInt(fs.dailyFreeWrites || 20000))}/day)</span>
                <span class="kv-val">${esc(fmtInt(fs.writes || 0))} (${esc(fmtPct(writeFreePct))})</span>
              </div>
              <div class="meter-rail">
                <div class="meter-fill ${writeFreePct > 85 ? 'critical' : writeFreePct > 60 ? 'warn' : ''}" style="width:${writeFreePct}%"></div>
              </div>
            </div>
          </div>

          <div class="panel-header" style="margin-top:10px;padding-top:14px;border-top:1px solid var(--border-faint);">
            <div>
              <div class="section-eyebrow">GENERATIVE LANGUAGE API</div>
              <h3 class="section-title">Gemini API Token Breakdown</h3>
            </div>
            <span class="mono" style="color:var(--neon-core);">${esc(fmtInt(gemini.requests || 0))} reqs · ${esc(fmtUsd(gemini.estimatedUsd || 0))}</span>
          </div>
          ${
            geminiModels.length === 0
              ? renderEmpty('No Gemini output token metrics recorded in this window.')
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Modality</th>
                    <th class="num">Output Tokens</th>
                    <th class="num">Est. USD</th>
                  </tr>
                </thead>
                <tbody>
                  ${geminiModels
                    .map((m) => {
                      const model = m.model || m.name || 'gemini';
                      const modality = m.modality || m.outputModality || m.output_modality || 'text';
                      const tokens = m.outputTokens ?? m.tokens ?? 0;
                      return `
                        <tr>
                          <td class="mono" style="color:var(--neon-core);">${esc(model)}</td>
                          <td><span class="badge ${String(modality).toLowerCase() === 'audio' ? 'badge-warn' : 'badge-hosting'}">${esc(String(modality).toUpperCase())}</span></td>
                          <td class="num">${esc(fmtInt(tokens))}</td>
                          <td class="num">${esc(fmtUsd(m.estimatedUsd ?? m.estUsd ?? 0))}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      </div>

      ${
        dailySpend.length > 0
          ? `
        <section class="panel">
          <div class="panel-header">
            <div>
              <div class="section-eyebrow">ESTIMATED DAILY BURN</div>
              <h2 class="section-title">Daily Spend Trend</h2>
            </div>
          </div>
          ${renderDailySpendChart(dailySpend)}
        </section>
      `
          : ''
      }
    `;
  }

  /* ---------- TAB 4: COST CONTROLS & CAPS ---------- */

  function renderControlsTab() {
    const c = state.data.controls || {};
    const alerts = Array.isArray(c.alerts) ? c.alerts : [];
    const projects = Array.isArray(c.projects) ? c.projects : [];
    const gcpChecks = Array.isArray(c.gcpAccountChecks) ? c.gcpAccountChecks : [];

    els.viewControls.innerHTML = `
      <section class="panel" id="alertsSection">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">GUARDRAIL GAPS &amp; REMEDIATION</div>
            <h2 class="section-title">Active Risk Alerts (${esc(fmtInt(alerts.length))})</h2>
            <p class="section-desc">Live gaps detected across Cloud Run scaling caps, user concurrency ceilings, rate limits, and GCP billing controls.</p>
          </div>
        </div>
        ${
          alerts.length === 0
            ? renderEmpty('✦ Zero active cost or user-cap alerts. All hosted projects are within guardrails.')
            : `
          <div class="alerts-stack">
            ${alerts.map((a) => renderAlertCard(a)).join('')}
          </div>
        `
        }
      </section>

      ${renderLimitsPanel('controlsLimitsPanel')}

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">PER-PROJECT SPENDING &amp; CAPACITY GUARDRAILS</div>
            <h2 class="section-title">Project Guardrails Matrix (${esc(fmtInt(projects.length))})</h2>
            <p class="section-desc">Live Cloud Run limits merged with declarative cost controls and saved overrides. Click <strong>Inspect / Edit Caps</strong> to adjust caps or copy remediation commands.</p>
          </div>
        </div>
        ${
          projects.length === 0
            ? renderEmpty('No projects found in cost-controls registry.')
            : `
          <div class="project-matrix">
            ${projects.map((p) => renderProjectGuardrailCard(p)).join('')}
          </div>
        `
        }
      </section>

      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">ACCOUNT-LEVEL SAFETY NET</div>
            <h2 class="section-title">GCP Account-Level Checks</h2>
          </div>
        </div>
        ${
          gcpChecks.length === 0
            ? renderEmpty('No account-level checks reported.')
            : `
          <div class="check-grid">
            ${gcpChecks
              .map(
                (chk) => `
              <div class="check-card">
                <div class="check-top">
                  <span class="check-name">${esc(chk.name || 'Check')}</span>
                  ${statusBadgeHtml(chk.status)}
                </div>
                <p class="check-detail">${esc(chk.detail || '')}</p>
                ${
                  chk.command
                    ? renderCmdBlock(chk.command, chk.name || 'setup command', {
                        title: chk.name || 'GCP Account Check',
                        project: 'gcp-account',
                        detail: chk.detail || '',
                      })
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </section>
    `;
  }

  /* ---------- Component Helpers ---------- */

  function renderEmpty(text) {
    return `
      <div class="empty-state">
        <span class="empty-spark">✧</span>
        <span>${esc(text)}</span>
      </div>
    `;
  }

  function renderLimitsPanel(panelId) {
    const limits = state.data.limits || {};
    const rawItems = Array.isArray(limits.items) ? limits.items : [];
    const items = [...rawItems].sort((a, b) => Number(b.pct || 0) - Number(a.pct || 0));
    const summary = limits.summary || {};
    const critical = Number(summary.critical ?? items.filter((i) => i.status === 'critical').length);
    const warning = Number(summary.warning ?? items.filter((i) => i.status === 'warning').length);
    const approachingTotal = critical + warning;
    const webhookConfigured = Boolean(limits.webhookConfigured);
    const writeDisabled = isWriteDisabled() || state.checkingAlerts;

    let summaryPillHtml = '<span class="limits-summary-pill is-clear">✦ ALL CLEAR</span>';
    if (critical > 0) {
      summaryPillHtml = `<span class="limits-summary-pill is-critical">🔥 ${esc(fmtInt(critical))} CRITICAL (≥90%)</span>`;
    } else if (warning > 0) {
      summaryPillHtml = `<span class="limits-summary-pill is-warning">⚠ ${esc(fmtInt(warning))} APPROACHING (≥75%)</span>`;
    }

    const webhookPillHtml = webhookConfigured
      ? '<span class="limits-webhook-pill is-active" title="NEON_ALERT_WEBHOOK_URL is configured for proactive push alerts"><span class="dot dot-ok"></span>Webhook Active</span>'
      : '<span class="limits-webhook-pill" title="Set NEON_ALERT_WEBHOOK_URL to receive Slack, Discord, or ntfy push alerts"><span class="dot dot-muted"></span>Dashboard-Only</span>';

    const checkBtnTitle = isWriteDisabled()
      ? 'Disabled in read-only / cloud-locked mode — configure NEON_ADMIN_KEY to enable alert checks'
      : 'Evaluate all limits now and trigger webhook alerts if ≥75%';

    const webhookCmd =
      'gcloud run services update neon-mission-control --region=us-central1 --project=neon-christmas-2026 --set-env-vars NEON_ALERT_WEBHOOK_URL=https://ntfy.sh/your-topic';

    return `
      <section class="panel limits-panel ${critical > 0 ? 'has-critical' : ''}" id="${esc(panelId)}">
        <div class="panel-header">
          <div>
            <div class="section-eyebrow">LIMIT PROXIMITY &amp; HEADROOM</div>
            <h2 class="section-title">Approaching Limits &amp; Headroom</h2>
            <p class="section-desc">Live utilization across free tiers, monthly spend budgets, daily user/token caps, and Cloud Run concurrency ceilings.</p>
          </div>
          <div class="limits-header-actions">
            ${summaryPillHtml}
            ${webhookPillHtml}
            ${
              webhookConfigured
                ? `<button type="button" class="btn btn-xs btn-subtle" data-check-alerts="test" title="${esc(
                    isWriteDisabled() ? checkBtnTitle : 'Send a test summary of the top 3 limits to the configured webhook'
                  )}" ${writeDisabled ? 'disabled' : ''}>Test Ping</button>`
                : ''
            }
            <button type="button" class="btn btn-xs btn-primary" data-check-alerts="check" title="${esc(checkBtnTitle)}" ${
              writeDisabled ? 'disabled' : ''
            }>${state.checkingAlerts ? 'Checking…' : 'Check Alerts Now'}</button>
          </div>
        </div>

        ${
          items.length === 0
            ? renderEmpty('No measurable free-tier, budget, or capacity limits reported for this window.')
            : `
          <div class="limits-list">
            ${items
              .map((item) => {
                const pctNum = Math.max(0, Number(item.pct || 0));
                const barWidth = pctNum > 0 ? Math.min(100, Math.max(1.5, pctNum)) : 0;
                const status = String(item.status || (pctNum >= 90 ? 'critical' : pctNum >= 75 ? 'warning' : pctNum >= 50 ? 'watch' : 'safe')).toLowerCase();
                const fillCls =
                  status === 'critical'
                    ? 'fill-critical'
                    : status === 'warning'
                    ? 'fill-warning'
                    : status === 'watch'
                    ? 'fill-watch'
                    : 'fill-safe';
                const pctCls = status === 'critical' ? 'is-critical' : status === 'warning' ? 'is-warning' : '';
                const curText = fmtLimitValue(item.current, item.unit);
                const limText = fmtLimitValue(item.limit, item.unit);
                const unitText = item.unit ? ` ${item.unit}` : '';
                return `
                  <div class="limit-row limit-status-${esc(status)}">
                    <div class="limit-row-head">
                      <div class="limit-title-group">
                        <span class="limit-label">${esc(item.label || item.id || 'Limit')}</span>
                        ${item.project ? `<span class="badge badge-site">${esc(item.project)}</span>` : ''}
                        <span class="limit-category-tag">${esc(limitCategoryLabel(item.category))}</span>
                      </div>
                      ${limitStatusBadgeHtml(status)}
                    </div>
                    <div class="limit-gauge-wrap">
                      <div class="limit-gauge-rail" role="progressbar" aria-valuenow="${esc(Math.round(pctNum))}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(item.label || 'Limit utilization')}">
                        <div class="limit-gauge-fill ${fillCls}" style="width:${barWidth.toFixed(1)}%"></div>
                        <span class="limit-gauge-tick tick-50" style="left:50%" title="50% watch"></span>
                        <span class="limit-gauge-tick tick-75" style="left:75%" title="75% approaching"></span>
                        <span class="limit-gauge-tick tick-90" style="left:90%" title="90% critical"></span>
                      </div>
                      <div class="limit-readout-row">
                        <span class="limit-usage-val"><strong>${esc(curText)}</strong> / ${esc(limText)}${esc(unitText)}</span>
                        <span class="limit-pct-eta">
                          <span class="limit-pct ${pctCls}">${esc(fmtLimitPct(pctNum))}</span>
                          ${item.etaText ? `<span class="kicker-sep">·</span><span class="limit-eta">${esc(item.etaText)}</span>` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        }

        ${
          !webhookConfigured
            ? `
          <details class="limit-webhook-tip">
            <summary>
              <span>✧ Dashboard-Only Alerts — expand for 1-line Slack / Discord / ntfy push webhook setup</span>
              <span>▾</span>
            </summary>
            <div class="limit-webhook-tip-body">
              <p>Enable proactive push alerts when any limit crosses 75% or 90% by setting <code>NEON_ALERT_WEBHOOK_URL</code> on Cloud Run (works with Slack, Discord, or ntfy.sh), plus an optional hourly Cloud Scheduler ping to <code>POST /api/admin/alerts/check</code>${
                approachingTotal > 0 ? ` (${esc(fmtInt(approachingTotal))} currently ≥75%)` : ''
              }:</p>
              ${renderCmdBlock(webhookCmd, 'webhook alert setup', {
                title: 'Configure NEON_ALERT_WEBHOOK_URL for proactive limit alerts',
                project: 'neon-mission-control',
                detail: 'Set --set-env-vars NEON_ALERT_WEBHOOK_URL=... and optionally add hourly Cloud Scheduler ping to POST /api/admin/alerts/check',
              })}
            </div>
          </details>
        `
            : ''
        }
      </section>
    `;
  }

  function renderCmdBlock(command, label, meta = {}) {
    const agConnected = isAntigravityConnected();
    const agTitle = meta.title || label || 'Remediation command';
    const agProject = meta.project || '';
    const agDetail = meta.detail || '';
    const agTooltip = agConnected
      ? 'Send this remediation command directly to a new Antigravity conversation'
      : 'Run Mission Control locally from Antigravity to send commands directly';

    return `
      <div class="cmd-block">
        <code class="cmd-text" style="background:none;border:none;padding:0;">${esc(command)}</code>
        <div class="cmd-actions">
          <button type="button" class="btn btn-xs btn-ghost" data-copy-cmd="${esc(command)}" data-copy-label="${esc(label || 'command')}">Copy</button>
          <button
            type="button"
            class="btn btn-xs btn-ag ${agConnected ? '' : 'btn-ag-unavailable'}"
            data-ag-cmd="${esc(command)}"
            data-ag-title="${esc(agTitle)}"
            data-ag-project="${esc(agProject)}"
            data-ag-detail="${esc(agDetail)}"
            title="${esc(agTooltip)}"
            ${agConnected ? '' : 'disabled'}
          >✦ Run in Antigravity</button>
        </div>
      </div>
    `;
  }

  function renderAlertCard(alert) {
    const sev = String(alert.severity || 'warn').toLowerCase();
    return `
      <div class="alert-card ${sev === 'critical' ? 'critical' : ''}">
        <div class="alert-head">
          <div class="alert-title-row">
            ${severityBadgeHtml(sev)}
            ${alert.project ? `<span class="badge badge-site">${esc(alert.project)}</span>` : ''}
            <span class="alert-title">${esc(alert.title || 'Guardrail gap')}</span>
          </div>
          ${
            alert.project
              ? `<button type="button" class="btn btn-xs btn-subtle" data-inspect-slug="${esc(alert.project)}">Inspect Project</button>`
              : ''
          }
        </div>
        ${alert.detail ? `<p class="alert-detail">${esc(alert.detail)}</p>` : ''}
        ${
          alert.command
            ? renderCmdBlock(alert.command, `${alert.project || 'gcp'} remediation`, {
                title: alert.title || `${alert.project || 'GCP'} remediation`,
                project: alert.project || '',
                detail: alert.detail || '',
              })
            : ''
        }
      </div>
    `;
  }

  function renderServiceCard(svc) {
    const freePct = Math.max(0, Math.min(100, Number(svc.freeTierPct || 0)));
    return `
      <div class="service-card">
        <div class="service-top">
          <div>
            <div class="service-cat">${esc(svc.category || 'Service')}</div>
            <div class="service-name">${esc(svc.name || svc.id || 'Service')}</div>
          </div>
          <div>
            <div class="service-usd">${esc(fmtUsd(svc.estimatedUsd || 0))}</div>
            <div class="service-proj">30d: ${esc(fmtUsd(svc.projected30dUsd || 0))}</div>
          </div>
        </div>
        <div class="service-usage">${esc(svc.usageSummary || 'No metered usage in window')}</div>
        <div>
          <div class="free-tier-meta">
            <span>FREE TIER USED</span>
            <span>${esc(fmtPct(freePct))}</span>
          </div>
          <div class="meter-rail">
            <div class="meter-fill ${freePct > 85 ? 'critical' : freePct > 60 ? 'warn' : ''}" style="width:${freePct}%"></div>
          </div>
        </div>
      </div>
    `;
  }

  function formatMaxConcurrent(p) {
    const live = p.liveCloudRun;
    const caps = p.userCaps || {};
    if (p.hosting === 'local' || p.hosting === 'plugin') {
      return { text: 'LOCAL / N/A', cls: '' };
    }
    if (live && live.maxInstanceCount != null && live.concurrency != null) {
      const total = Number(live.maxInstanceCount) * Number(live.concurrency);
      return {
        text: `${fmtInt(total)} (${live.maxInstanceCount} × ${live.concurrency})`,
        cls: 'ok',
      };
    }
    if (live && (live.effectiveMaxInstances != null || live.serviceMaxInstances != null) && live.concurrency != null) {
      const eff = Number(live.effectiveMaxInstances ?? live.serviceMaxInstances);
      const total = eff * Number(live.concurrency);
      return {
        text: `${fmtInt(total)} (default ${eff} × ${live.concurrency})`,
        cls: 'warn',
      };
    }
    if (caps.maxActiveSessions != null) {
      return { text: `${fmtInt(caps.maxActiveSessions)} WS sessions`, cls: 'ok' };
    }
    if (caps.maxConcurrentUsers != null) {
      return { text: `${fmtInt(caps.maxConcurrentUsers)} users`, cls: 'ok' };
    }
    if (p.hosting === 'vercel') {
      return { text: 'STATIC CDN', cls: '' };
    }
    return { text: 'UNBOUNDED', cls: 'danger' };
  }

  function renderProjectGuardrailCard(p) {
    const sc = p.spendingControls || {};
    const uc = p.userCaps || {};
    const live = p.liveCloudRun || null;
    const maxConc = formatMaxConcurrent(p);
    const gapsCount = Array.isArray(p.gaps) ? p.gaps.length : 0;
    const href = safeUrl(p.url);

    let scalingText = '—';
    if (live) {
      const minI = live.minInstanceCount ?? 0;
      const maxI = live.maxInstanceCount != null ? live.maxInstanceCount : 'unset';
      const spec = [live.cpu ? `${live.cpu}vCPU` : '', live.memory || ''].filter(Boolean).join('/');
      scalingText = `min ${minI} / max ${maxI}${spec ? ` · ${spec}` : ''}`;
    } else if (p.cloudRunService) {
      scalingText = 'Cloud Run offline';
    }

    const hardCap = String(sc.hardCapStatus || 'missing').toLowerCase();
    const hardCapCls = hardCap === 'enforced' ? 'ok' : hardCap === 'partial' ? 'warn' : hardCap === 'missing' ? 'danger' : '';

    return `
      <article class="project-card status-${esc(String(p.status || 'local').toLowerCase())}">
        <div class="project-head">
          <div class="project-ident">
            <div class="project-title-row">
              <span class="project-name">${esc(p.name || p.slug)}</span>
              <span class="badge badge-hosting">${esc(String(p.hosting || 'local').toUpperCase())}</span>
              ${statusBadgeHtml(p.status)}
              <span class="project-score">SCORE ${esc(p.protectedCount ?? 0)}/${esc(p.totalChecks ?? 0)}</span>
              ${gapsCount > 0 ? `<span class="badge badge-warn">${esc(fmtInt(gapsCount))} gap${gapsCount === 1 ? '' : 's'}</span>` : ''}
            </div>
            <div class="project-meta-row">
              <span>slug: ${esc(p.slug)}</span>
              ${p.gcpProject ? `<span>· gcp: ${esc(p.gcpProject)}</span>` : ''}
              ${href ? `<span>· <a href="${esc(href)}" target="_blank" rel="noreferrer">${esc(href.replace(/^https?:\/\//, ''))} ↗</a></span>` : ''}
            </div>
          </div>

          <button type="button" class="btn btn-primary btn-xs" data-inspect-slug="${esc(p.slug)}">
            Inspect / Edit Caps ✦
          </button>
        </div>

        <div class="caps-columns">
          <div class="cap-group">
            <div class="cap-group-title">Spending Controls</div>
            <div class="cap-grid">
              <div class="cap-item">
                <span class="cap-k">MONTHLY BUDGET CAP</span>
                <span class="cap-v ${sc.monthlyBudgetUsd != null ? 'ok' : ''}">${sc.monthlyBudgetUsd != null ? esc(fmtUsd(sc.monthlyBudgetUsd)) : 'Not set'}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">HARD CAP STATUS</span>
                <span class="cap-v ${hardCapCls}">${esc(hardCap.toUpperCase())}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">CLOUD RUN SCALING</span>
                <span class="cap-v">${esc(scalingText)}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">DAILY LLM / TOKEN CAP</span>
                <span class="cap-v">${sc.llmTokenCapDaily != null ? esc(`${fmtInt(sc.llmTokenCapDaily)} tok`) : '—'}</span>
              </div>
            </div>
          </div>

          <div class="cap-group">
            <div class="cap-group-title">User &amp; Capacity Caps</div>
            <div class="cap-grid">
              <div class="cap-item">
                <span class="cap-k">MAX CONCURRENT USERS</span>
                <span class="cap-v ${maxConc.cls}">${esc(maxConc.text)}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">PER-IP RATE LIMIT</span>
                <span class="cap-v ${uc.rateLimitPerIpPerMin != null ? 'ok' : p.hosting === 'cloud-run' ? 'warn' : ''}">${uc.rateLimitPerIpPerMin != null ? esc(`${fmtInt(uc.rateLimitPerIpPerMin)} req/min`) : 'Unbounded'}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">DAILY USER CAP</span>
                <span class="cap-v">${uc.dailyUserCap != null ? esc(fmtInt(uc.dailyUserCap)) : '—'}</span>
              </div>
              <div class="cap-item">
                <span class="cap-k">KILL SWITCH</span>
                <span class="cap-v ${uc.killSwitchEnabled ? 'danger' : ''}">${uc.killSwitchEnabled ? 'ENGAGED (PAUSED)' : 'Armed / Off'}</span>
              </div>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderBreakdownList(items, emptyCopy) {
    if (!items || items.length === 0) return renderEmpty(emptyCopy);
    const max = Math.max(1, ...items.map((i) => i.count));
    return `
      <div class="kv-list">
        ${items
          .slice(0, 8)
          .map((item) => {
            const pct = Math.round((item.count / max) * 100);
            return `
              <div class="kv-row">
                <div class="kv-top">
                  <span class="kv-name" title="${esc(item.name)}">${esc(item.name)}</span>
                  <span class="kv-val">${esc(fmtInt(item.count))}</span>
                </div>
                <div class="inline-bar-track">
                  <div class="inline-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderDailyTrendChart(trend) {
    if (!trend || trend.length === 0) {
      return renderEmpty('No daily trend buckets available for this window yet.');
    }

    const w = 640;
    const h = 140;
    const padX = 24;
    const padTop = 14;
    const padBot = 24;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBot;

    const maxVal = Math.max(
      1,
      ...trend.map((d) => Math.max(Number(d.pageviews || 0) + Number(d.actions || 0), Number(d.visitors || 0)))
    );

    const step = innerW / Math.max(1, trend.length);
    const barW = Math.min(28, Math.max(8, step * 0.56));

    const bars = trend
      .map((d, idx) => {
        const pv = Number(d.pageviews || 0);
        const act = Number(d.actions || 0);
        const total = pv + act;
        const x = padX + idx * step + (step - barW) / 2;
        const totalH = (total / maxVal) * innerH;
        const pvH = (pv / maxVal) * innerH;
        const actH = Math.max(0, totalH - pvH);
        const yPv = padTop + innerH - pvH;
        const yAct = yPv - actH;
        const label = String(d.day || '').slice(5);
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${yPv.toFixed(1)}" width="${barW.toFixed(1)}" height="${pvH.toFixed(1)}" rx="2" fill="rgba(255, 122, 26, 0.55)">
              <title>${esc(d.day)}: ${esc(fmtInt(pv))} views, ${esc(fmtInt(act))} actions, ${esc(fmtInt(d.visitors || 0))} visitors</title>
            </rect>
            ${
              actH > 0
                ? `<rect x="${x.toFixed(1)}" y="${yAct.toFixed(1)}" width="${barW.toFixed(1)}" height="${actH.toFixed(1)}" rx="2" fill="#FFF3D6"></rect>`
                : ''
            }
            ${
              trend.length <= 14 || idx % Math.ceil(trend.length / 10) === 0
                ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="#8C7365" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(label)}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    const visitorPoints = trend
      .map((d, idx) => {
        const x = padX + idx * step + step / 2;
        const y = padTop + innerH - (Number(d.visitors || 0) / maxVal) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return `
      <div class="chart-box">
        <div class="chart-legend">
          <span class="legend-item"><span class="legend-swatch" style="background:rgba(255,122,26,0.7);"></span> Pageviews</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#FFF3D6;"></span> Custom Actions</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#FF9F3A;"></span> Unique Visitors</span>
        </div>
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Daily telemetry trend">
          <line x1="${padX}" y1="${padTop + innerH}" x2="${w - padX}" y2="${padTop + innerH}" stroke="rgba(255,122,26,0.2)" stroke-width="1" />
          ${bars}
          ${
            trend.length > 1
              ? `<polyline fill="none" stroke="#FF9F3A" stroke-width="2" points="${visitorPoints}" />`
              : ''
          }
        </svg>
      </div>
    `;
  }

  function renderDailySpendChart(dailySpend) {
    const w = 640;
    const h = 130;
    const padX = 24;
    const padTop = 14;
    const padBot = 24;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBot;

    const maxVal = Math.max(0.01, ...dailySpend.map((d) => Number(d.totalUsd ?? d.estimatedUsd ?? d.usd ?? d.total ?? 0)));
    const step = innerW / Math.max(1, dailySpend.length);
    const barW = Math.min(26, Math.max(8, step * 0.55));

    const bars = dailySpend
      .map((d, idx) => {
        const val = Number(d.totalUsd ?? d.estimatedUsd ?? d.usd ?? d.total ?? 0);
        const bh = (val / maxVal) * innerH;
        const x = padX + idx * step + (step - barW) / 2;
        const y = padTop + innerH - bh;
        const label = String(d.day || d.date || '').slice(5);
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="rgba(255, 122, 26, 0.72)">
              <title>${esc(d.day || d.date || '')}: ${esc(fmtUsd(val))}</title>
            </rect>
            ${
              dailySpend.length <= 14 || idx % Math.ceil(dailySpend.length / 10) === 0
                ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="#8C7365" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(label)}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    return `
      <div class="chart-box">
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Daily estimated spend">
          <line x1="${padX}" y1="${padTop + innerH}" x2="${w - padX}" y2="${padTop + innerH}" stroke="rgba(255,122,26,0.2)" stroke-width="1" />
          ${bars}
        </svg>
      </div>
    `;
  }

  /* ---------- Slide-Over Drawer ---------- */

  function openDrawer(slug) {
    const projects = Array.isArray(state.data?.controls?.projects) ? state.data.controls.projects : [];
    const p = projects.find((item) => item.slug === slug);
    if (!p) return;

    state.drawerSlug = slug;
    track('admin_inspect_project', slug);

    const sc = p.spendingControls || {};
    const uc = p.userCaps || {};
    const gaps = Array.isArray(p.gaps) ? p.gaps : [];
    const cmds = Array.isArray(p.remediationCommands) ? p.remediationCommands : [];
    const readOnly = state.data?.authMode === 'cloud-readonly' || state.data?.authMode === 'cloud-locked';

    els.drawerEyebrow.textContent = `${String(p.hosting || 'local').toUpperCase()} · ${p.gcpProject || 'LOCAL'}`;
    els.drawerTitle.textContent = p.name || p.slug;

    els.drawerBody.innerHTML = `
      <div class="drawer-section">
        <div class="project-title-row">
          ${statusBadgeHtml(p.status)}
          <span class="project-score">GUARDRAIL SCORE ${esc(p.protectedCount ?? 0)}/${esc(p.totalChecks ?? 0)}</span>
        </div>
        ${
          readOnly
            ? `
          <div class="notice-banner">
            <span class="notice-icon">⚠</span>
            <span><strong>Cloud Read-Only Mode:</strong> Set <code>NEON_ADMIN_KEY</code> on Cloud Run to enable saving control overrides from the browser.</span>
          </div>
        `
            : ''
        }
      </div>

      ${
        gaps.length > 0
          ? `
        <div class="drawer-section">
          <div class="drawer-section-title">Detected Gaps (${esc(fmtInt(gaps.length))})</div>
          <div class="alerts-stack">
            ${gaps
              .map(
                (g) => `
              <div class="alert-card ${g.severity === 'critical' ? 'critical' : ''}">
                <div class="alert-title-row">
                  ${severityBadgeHtml(g.severity)}
                  <span class="alert-title">${esc(g.title || 'Gap')}</span>
                </div>
                ${g.detail ? `<p class="alert-detail">${esc(g.detail)}</p>` : ''}
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
          : ''
      }

      ${
        cmds.length > 0
          ? `
        <div class="drawer-section">
          <div class="drawer-section-title">Remediation Commands</div>
          ${cmds
            .map(
              (c) => `
            <div class="field">
              <span class="field-label">${esc(c.label || 'Command')}</span>
              ${renderCmdBlock(c.command || '', c.label || slug, {
                title: c.label || `${p.name || slug} remediation`,
                project: p.slug,
                detail: c.detail || (gaps.length > 0 ? gaps.map((g) => g.title).filter(Boolean).join('; ') : ''),
              })}
            </div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }

      <form id="drawerControlForm" class="drawer-section">
        <div class="drawer-section-title">Edit Spending &amp; User Caps</div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="f_monthlyBudgetUsd">MONTHLY BUDGET CAP (USD)</label>
            <input type="number" step="0.5" min="0" id="f_monthlyBudgetUsd" class="text-input mono-input" value="${esc(sc.monthlyBudgetUsd ?? '')}" placeholder="e.g. 25" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label class="field-label" for="f_llmTokenCapDaily">DAILY LLM TOKEN CAP</label>
            <input type="number" step="1000" min="0" id="f_llmTokenCapDaily" class="text-input mono-input" value="${esc(sc.llmTokenCapDaily ?? '')}" placeholder="e.g. 250000" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label class="field-label" for="f_maxConcurrentUsers">MAX CONCURRENT USERS</label>
            <input type="number" step="1" min="0" id="f_maxConcurrentUsers" class="text-input mono-input" value="${esc(uc.maxConcurrentUsers ?? '')}" placeholder="e.g. 80" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label class="field-label" for="f_maxActiveSessions">MAX ACTIVE SESSIONS (WS)</label>
            <input type="number" step="1" min="0" id="f_maxActiveSessions" class="text-input mono-input" value="${esc(uc.maxActiveSessions ?? '')}" placeholder="e.g. 10" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label class="field-label" for="f_rateLimitPerIpPerMin">RATE LIMIT (REQ/MIN/IP)</label>
            <input type="number" step="1" min="0" id="f_rateLimitPerIpPerMin" class="text-input mono-input" value="${esc(uc.rateLimitPerIpPerMin ?? '')}" placeholder="e.g. 60" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label class="field-label" for="f_dailyUserCap">DAILY USER CAP</label>
            <input type="number" step="1" min="0" id="f_dailyUserCap" class="text-input mono-input" value="${esc(uc.dailyUserCap ?? '')}" placeholder="e.g. 500" ${readOnly ? 'disabled' : ''} />
          </div>
          <div class="field full">
            <label class="toggle-row" for="f_killSwitchEnabled">
              <div>
                <div class="field-label" style="color:var(--neon-core);">EMERGENCY KILL SWITCH</div>
                <div class="mono-dim">Flag project as paused/blocked in admin policy</div>
              </div>
              <input type="checkbox" id="f_killSwitchEnabled" ${uc.killSwitchEnabled ? 'checked' : ''} ${readOnly ? 'disabled' : ''} />
            </label>
          </div>
          <div class="field full">
            <label class="field-label" for="f_notes">OPERATOR NOTES</label>
            <textarea id="f_notes" class="textarea-input" placeholder="Document budget rationale, deploy flags, or cap exceptions…" ${readOnly ? 'disabled' : ''}>${esc(sc.notes || uc.notes || '')}</textarea>
          </div>
        </div>

        <div class="drawer-actions">
          <button type="button" class="btn btn-ghost" data-action="close-drawer">Cancel</button>
          <button type="submit" id="drawerSaveBtn" class="btn btn-primary" ${readOnly ? 'disabled' : ''}>Save Guardrails ✦</button>
        </div>
      </form>
    `;

    els.drawerBackdrop.classList.remove('hidden');
    els.controlDrawer.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    const form = document.getElementById('drawerControlForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (readOnly || state.saving) return;

        const parseNum = (id) => {
          const val = document.getElementById(id)?.value?.trim();
          if (val === '' || val === undefined) return null;
          const n = Number(val);
          return Number.isFinite(n) && n >= 0 ? n : null;
        };

        const notes = (document.getElementById('f_notes')?.value || '').trim();
        const payload = {
          spendingControls: {
            monthlyBudgetUsd: parseNum('f_monthlyBudgetUsd'),
            llmTokenCapDaily: parseNum('f_llmTokenCapDaily'),
            notes,
          },
          userCaps: {
            maxConcurrentUsers: parseNum('f_maxConcurrentUsers'),
            maxActiveSessions: parseNum('f_maxActiveSessions'),
            rateLimitPerIpPerMin: parseNum('f_rateLimitPerIpPerMin'),
            dailyUserCap: parseNum('f_dailyUserCap'),
            killSwitchEnabled: Boolean(document.getElementById('f_killSwitchEnabled')?.checked),
            notes,
          },
          notes,
        };

        saveProjectControls(slug, payload);
      });
    }
  }

  function closeDrawer() {
    state.drawerSlug = null;
    els.drawerBackdrop.classList.add('hidden');
    els.controlDrawer.classList.add('hidden');
    document.body.style.overflow = '';
  }

  /* ---------- Auth Modal ---------- */

  function openAuthModal(errorMsg = '', options = {}) {
    const cloudLocked = Boolean(options && options.cloudLocked);
    els.adminKeyInput.value = '';

    if (cloudLocked) {
      if (els.authModalTitle) els.authModalTitle.textContent = '⚠ Cloud Admin Locked';
      if (els.authModalCopy) {
        els.authModalCopy.innerHTML =
          '<code>NEON_ADMIN_KEY</code> is not yet configured on this Cloud Run service. Visitors cannot view admin telemetry, spend metrics, or guardrail gaps until <code>NEON_ADMIN_KEY</code> is set on the Cloud Run service.';
      }
      if (els.authKeyLabel) els.authKeyLabel.classList.add('hidden');
      els.adminKeyInput.classList.add('hidden');
      els.adminKeyInput.required = false;
      if (els.authSubmitBtn) els.authSubmitBtn.classList.add('hidden');
      els.authClearBtn.classList.add('hidden');
      els.authCancelBtn.textContent = 'Close';
      const detailMsg =
        options.message ||
        'Configure NEON_ADMIN_KEY on the Cloud Run service (env var or Secret Manager), then refresh.';
      els.authError.textContent = detailMsg;
      els.authError.classList.remove('hidden');
      els.authModal.classList.remove('hidden');
      return;
    }

    if (els.authModalTitle) els.authModalTitle.textContent = '✦ Admin Key Required';
    if (els.authModalCopy) {
      els.authModalCopy.innerHTML =
        'This admin endpoint is protected by <code>NEON_ADMIN_KEY</code>. Enter the key to unlock live telemetry, spend metrics, and guardrail editing for this browser session.';
    }
    if (els.authKeyLabel) els.authKeyLabel.classList.remove('hidden');
    els.adminKeyInput.classList.remove('hidden');
    els.adminKeyInput.required = true;
    if (els.authSubmitBtn) els.authSubmitBtn.classList.remove('hidden');
    els.authCancelBtn.textContent = 'Cancel';

    if (errorMsg) {
      els.authError.textContent = errorMsg;
      els.authError.classList.remove('hidden');
    } else {
      els.authError.classList.add('hidden');
      els.authError.textContent = '';
    }
    if (getStoredKey()) {
      els.authClearBtn.classList.remove('hidden');
    } else {
      els.authClearBtn.classList.add('hidden');
    }
    els.authModal.classList.remove('hidden');
    setTimeout(() => els.adminKeyInput.focus(), 40);
  }

  function closeAuthModal() {
    els.authModal.classList.add('hidden');
  }

  /* ---------- Navigation & Events ---------- */

  function switchTab(tabName) {
    if (!['overview', 'usage', 'spend', 'controls'].includes(tabName)) return;
    state.tab = tabName;
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      const spark = btn.querySelector('.tab-spark');
      if (spark) spark.textContent = active ? '✦' : '✧';
    });
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${tabName}`);
    });
    track('admin_tab_switch', tabName);
  }

  function bindEvents() {
    // Window segmented toggle
    els.windowToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-window]');
      if (!btn) return;
      const win = btn.dataset.window;
      if (win === state.window) return;
      state.window = win;
      els.windowToggle.querySelectorAll('.seg-btn').forEach((b) => {
        const active = b.dataset.window === win;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      track('admin_window_change', win);
      fetchOverview();
    });

    // Refresh button
    els.refreshBtn.addEventListener('click', () => {
      track('admin_refresh', state.window);
      fetchOverview();
    });

    // Tab clicks
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Global delegated clicks
    document.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-copy-cmd]');
      if (copyBtn) {
        copyText(copyBtn.dataset.copyCmd, copyBtn.dataset.copyLabel);
        return;
      }

      const agBtn = e.target.closest('[data-ag-cmd]');
      if (agBtn) {
        runInAntigravity(agBtn);
        return;
      }

      const checkAlertsBtn = e.target.closest('[data-check-alerts]');
      if (checkAlertsBtn) {
        checkLimitAlerts(checkAlertsBtn, { test: checkAlertsBtn.dataset.checkAlerts === 'test' });
        return;
      }

      const inspectBtn = e.target.closest('[data-inspect-slug]');
      if (inspectBtn) {
        openDrawer(inspectBtn.dataset.inspectSlug);
        return;
      }

      const siteBtn = e.target.closest('[data-site-filter]');
      if (siteBtn) {
        const nextSite = siteBtn.dataset.siteFilter;
        if (nextSite !== state.site) {
          state.site = nextSite;
          track('admin_site_filter', nextSite);
          fetchOverview();
        }
        return;
      }

      const jumpBtn = e.target.closest('[data-jump-tab]');
      if (jumpBtn) {
        switchTab(jumpBtn.dataset.jumpTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === 'scroll-alerts') {
          switchTab('controls');
          setTimeout(() => {
            document.getElementById('alertsSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 40);
        } else if (action === 'close-drawer') {
          closeDrawer();
        } else if (action === 'retry-fetch') {
          fetchOverview();
        }
      }
    });

    // Drawer close
    els.drawerCloseBtn.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);

    // Keyboard Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.authModal.classList.contains('hidden')) closeAuthModal();
        else if (!els.controlDrawer.classList.contains('hidden')) closeDrawer();
      }
    });

    // Auth modal controls
    els.authKeyBtn.addEventListener('click', () => {
      if (els.authKeyBtn.dataset.cloudLocked === '1') {
        openAuthModal('', { cloudLocked: true });
      } else {
        openAuthModal('');
      }
    });
    els.authCancelBtn.addEventListener('click', closeAuthModal);
    els.authClearBtn.addEventListener('click', () => {
      setStoredKey('');
      closeAuthModal();
      showToast('Cleared saved admin key');
      fetchOverview();
    });
    els.authForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const key = els.adminKeyInput.value.trim();
      if (!key) return;
      setStoredKey(key);
      fetchOverview();
    });
  }

  bindEvents();
  fetchOverview();
})();
