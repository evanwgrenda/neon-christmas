(function () {
  const DATA = window.NEON_HUB_DATA;
  if (!DATA) {
    document.body.innerHTML =
      '<div style="padding:48px;font-family:monospace;color:#FFF3D6">Missing mission-control/data/hub-data.js — run <code>npm run sync</code> first.</div>';
    return;
  }

  const dropsById = new Map((DATA.registry.drops || []).map((d) => [d.id, d]));

  function getDropsForDay(dayNum) {
    const dayObj = DATA.registry.days.find((d) => d.day === dayNum);
    if (!dayObj) return [];
    return (dayObj.dropIds || []).map((id) => dropsById.get(id)).filter(Boolean);
  }

  function getBankedDrops() {
    return (DATA.registry.drops || []).filter((d) => d.status === 'banked' || (d.day === null && d.status !== 'unlit'));
  }

  const initialPackKeys = Object.keys(DATA.socialPacks || {}).sort();

  const state = {
    view: 'switchboard',
    actFilter: 'all',
    inspectorMode: 'day', // 'day' | 'banked'
    selectedDay: DATA.registry.days.find((d) => d.status === 'shipped')?.day || 1,
    selectedDropId: null,
    vaultFolder: 'all',
    vaultSearch: '',
    selectedNoteId: 'HOME',
    selectedPackKey: initialPackKeys.find((k) => k.startsWith('day-')) || initialPackKeys[0] || '',
    activeSlideIndex: 0,
    telemetryWindow: '7d',
    telemetryData: null
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = `✦ ${msg}`;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(`Copied ${label}`);
    }
  }

  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      const spark = btn.querySelector('.tab-spark');
      if (spark) spark.textContent = active ? '✦' : '✧';
    });
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${viewName}`);
    });
    if (typeof window.neonTrack === 'function') {
      window.neonTrack('tab_switch', viewName);
    }
    if (viewName === 'telemetry') {
      loadTelemetry();
    }
  }

  function renderTelemetry() {
    const s = DATA.stats;
    document.getElementById('statLit').textContent = `${String(s.litDaysCount).padStart(2, '0')} / ${s.totalDays}`;
    document.getElementById('statDrops').textContent = String(s.shippedDropsCount).padStart(2, '0');
    document.getElementById('statBanked').textContent = String(s.bankedDropsCount).padStart(2, '0');
    document.getElementById('statVault').textContent = `${s.vaultNotesCount} notes · ${s.memoryLines}/300 ln`;
    document.getElementById('progressFill').style.width = `${Math.max(4, s.percent)}%`;
    document.getElementById('syncedTimestamp').textContent = `SYNCED ${new Date(DATA.generatedAt).toLocaleString()}`;
  }

  /* ---------- VIEW 1: SWITCHBOARD + BANKED BUFFER ---------- */
  function renderNodeGrid() {
    const grid = document.getElementById('nodeGrid');
    const days = DATA.registry.days.filter((d) =>
      state.actFilter === 'all' ? true : d.act.startsWith(state.actFilter)
    );

    grid.innerHTML = days
      .map((d) => {
        const drops = getDropsForDay(d.day);
        const shippedCount = drops.filter((x) => x.status === 'shipped').length;
        const lead = drops.find((x) => x.featured) || drops[0];
        const spark = d.status === 'shipped' ? '✦' : d.status === 'building' ? '◐' : '✧';
        const selectedClass = state.inspectorMode === 'day' && d.day === state.selectedDay ? 'selected' : '';
        const multCount = shippedCount > 1 ? shippedCount : drops.length > 1 ? drops.length : 0;
        const cardTitle = lead ? lead.title : d.theme;
        const footerLabel =
          drops.length > 1
            ? `${d.act.split(':')[0]} · ${drops.length} drops`
            : `${d.act.split(':')[0]} · ${lead?.category || 'slot'}`;

        return `
          <button class="node-card status-${esc(d.status)} ${selectedClass}" data-day="${d.day}">
            <div class="node-top">
              <span class="node-day">DAY ${String(d.day).padStart(2, '0')}</span>
              <span class="node-spark-wrap">
                ${multCount > 1 ? `<span class="drop-mult">×${multCount}</span>` : ''}
                <span class="node-spark">${spark}</span>
              </span>
            </div>
            <div class="node-title">${esc(cardTitle)}</div>
            <div class="node-act">${esc(footerLabel)}</div>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll('.node-card').forEach((card) => {
      card.addEventListener('click', () => {
        state.inspectorMode = 'day';
        state.selectedDay = Number(card.dataset.day);
        const drops = getDropsForDay(state.selectedDay);
        state.selectedDropId = (drops.find((x) => x.featured) || drops[0])?.id || null;
        renderNodeGrid();
        renderBankedPanel();
        renderDayInspector();
      });
    });
  }

  function renderBankedPanel() {
    const panel = document.getElementById('bankedPanel');
    const banked = getBankedDrops();

    if (!banked.length) {
      panel.innerHTML = `
        <div class="banked-empty">
          <div>
            <div class="section-eyebrow">BANKED RELEASE BUFFER · 0 QUEUED</div>
            <span>Build ahead on high-energy days and hold extra repos ready for busy workdays.</span>
          </div>
          <code>npm run scaffold -- --slug &lt;name&gt; --bank</code>
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <div class="panel-header compact">
        <div>
          <div class="section-eyebrow">BANKED RELEASE BUFFER · ${banked.length} READY</div>
          <h3 class="section-title">Ahead-of-Schedule Drops</h3>
        </div>
        <span class="mono-dim">Assign to any day via npm run assign</span>
      </div>
      <div class="banked-grid">
        ${banked
          .map(
            (b) => `
          <button class="banked-card ${state.inspectorMode === 'banked' && state.selectedDropId === b.id ? 'selected' : ''}" data-drop-id="${esc(b.id)}">
            <div class="node-top">
              <span class="node-day">${esc(b.repoName)}</span>
              <span class="badge">${esc(b.status)}</span>
            </div>
            <div class="node-title" style="color:var(--neon-core);">${esc(b.title)}</div>
            <div class="node-act">${esc(b.category)}</div>
          </button>
        `
          )
          .join('')}
      </div>
    `;

    panel.querySelectorAll('.banked-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inspectorMode = 'banked';
        state.selectedDropId = btn.dataset.dropId;
        renderNodeGrid();
        renderBankedPanel();
        renderDayInspector();
      });
    });
  }

  function renderDropDossier(drop, dayObj) {
    const isLit = drop.status === 'shipped';
    const dayPad = dayObj ? String(dayObj.day).padStart(2, '0') : null;
    const dropPackKey = `drop-${drop.slug}`;
    const dailyPackKey = dayPad ? `day-${dayPad}` : null;
    const hasDropPack = Boolean(DATA.socialPacks?.[dropPackKey]);
    const hasDailyPack = Boolean(dailyPackKey && DATA.socialPacks?.[dailyPackKey]);

    const matchingLog =
      (drop.shipLog && DATA.vault.find((n) => n.path === drop.shipLog)) ||
      DATA.vault.find((n) => n.id === `ship-logs/day-${dayPad}-${drop.slug}`) ||
      DATA.vault.find((n) => n.id === `ship-logs/drop-${drop.slug}`);
    const matchingIdea = DATA.vault.find((n) => n.id === `ideas/${drop.slug}`);
    const assignCmd = `npm run assign -- --slug ${drop.slug} --day <N> --ship`;

    return `
      <div>
        <div class="inspector-badges" style="margin-bottom:10px;">
          <span class="badge ${isLit ? 'badge-live' : ''}">${isLit ? '✦ SHIPPED' : drop.status === 'banked' ? '◐ BANKED' : drop.status === 'building' ? '◐ BUILDING' : '✧ UNLIT'}</span>
          <span class="badge">${esc(drop.repoName)}</span>
          <span class="badge">${esc(drop.category)}</span>
        </div>
        <h3 class="inspector-title ${isLit ? 'neon-text' : ''}">${esc(drop.title)}</h3>
      </div>

      <p class="inspector-tagline">${esc(drop.tagline)}</p>

      ${
        drop.highlights && drop.highlights.length
          ? `
        <div>
          <div class="section-eyebrow" style="margin-bottom:8px;">SHIPPED ORGANS</div>
          <ul class="inspector-list">
            ${drop.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }

      ${
        drop.installCmd
          ? `
        <div>
          <div class="section-eyebrow" style="margin-bottom:8px;">INSTALL AS ANTIGRAVITY PLUGIN</div>
          <div class="cmd-box">
            <code>${esc(drop.installCmd)}</code>
            <button class="btn" id="copyInstallBtn">Copy</button>
          </div>
        </div>
      `
          : `
        <div>
          <div class="section-eyebrow" style="margin-bottom:8px;">${drop.status === 'banked' ? 'DEPLOY TO A CALENDAR DAY' : 'PLANNED REPO'}</div>
          <div class="cmd-box">
            <code style="color:${drop.status === 'banked' ? '#FFF3D6' : '#8C7365'};">${esc(drop.status === 'banked' ? assignCmd : `evanwgrenda/${drop.repoName}`)}</code>
            ${drop.status === 'banked' ? '<button class="btn" id="copyAssignBtn">Copy</button>' : ''}
          </div>
        </div>
      `
      }

      <div class="action-row">
        ${drop.liveUrl ? `<a class="btn neon-border" id="openLiveAppBtn" href="${esc(drop.liveUrl)}" target="_blank" rel="noreferrer">Open Live App ↗</a>` : ''}
        ${drop.repoUrl ? `<a class="btn ${drop.liveUrl ? 'btn-ghost' : ''}" href="${esc(drop.repoUrl)}" target="_blank" rel="noreferrer">Open GitHub Repo ↗</a>` : ''}
        ${
          matchingLog
            ? `<button class="btn btn-ghost" id="openShipLogBtn" data-note="${esc(matchingLog.id)}">Read Ship Log →</button>`
            : matchingIdea
              ? `<button class="btn btn-ghost" id="openIdeaBtn" data-note="${esc(matchingIdea.id)}">Open Idea Note →</button>`
              : ''
        }
        ${hasDailyPack ? `<button class="btn btn-ghost" id="openDailyPackBtn" data-pack="${esc(dailyPackKey)}">Day ${dayPad} Rollup Pack ⚡</button>` : ''}
        ${hasDropPack ? `<button class="btn btn-ghost" id="openDropPackBtn" data-pack="${esc(dropPackKey)}">Drop Spotlight Pack ⚡</button>` : ''}
      </div>
    `;
  }

  function renderDayInspector() {
    const panel = document.getElementById('dayInspector');

    if (state.inspectorMode === 'banked') {
      const drop = dropsById.get(state.selectedDropId);
      if (!drop) return;
      panel.innerHTML = `
        <div class="section-eyebrow">BANKED BUFFER · UNASSIGNED</div>
        ${renderDropDossier(drop, null)}
      `;
      wireInspectorActions(drop);
      return;
    }

    const dayObj = DATA.registry.days.find((x) => x.day === state.selectedDay);
    if (!dayObj) return;

    const dayPad = String(dayObj.day).padStart(2, '0');
    const drops = getDropsForDay(dayObj.day);
    let activeDrop = drops.find((x) => x.id === state.selectedDropId) || drops.find((x) => x.featured) || drops[0] || null;
    if (activeDrop) state.selectedDropId = activeDrop.id;

    if (!activeDrop) {
      panel.innerHTML = `
        <div class="inspector-badges">
          <span class="badge">✧ OPEN SLOT</span>
          <span class="badge">DAY ${dayPad} · ${esc(dayObj.date)}</span>
        </div>
        <div>
          <div class="section-eyebrow">${esc(dayObj.act)}</div>
          <h3 class="inspector-title">${esc(dayObj.theme)}</h3>
        </div>
        <p class="inspector-tagline">Open calendar node—ready for an audience-voted drop from The Neon Queue or a promoted build from your Banked Buffer.</p>
        <div class="cmd-box">
          <code>npm run scaffold -- --slug &lt;slug&gt; --day ${dayObj.day}</code>
        </div>
      `;
      return;
    }

    const dropTabsHtml =
      drops.length > 1
        ? `
      <div>
        <div class="section-eyebrow" style="margin-bottom:8px;">DROPS ON DAY ${dayPad} (${drops.length})</div>
        <div class="drop-tabs">
          ${drops
            .map(
              (d) =>
                `<button class="drop-tab ${d.id === activeDrop.id ? 'active' : ''}" data-drop="${esc(d.id)}">${d.status === 'shipped' ? '✦' : '✧'} ${esc(d.repoName)}</button>`
            )
            .join('')}
        </div>
      </div>
    `
        : '';

    panel.innerHTML = `
      <div class="inspector-badges">
        <span class="badge">DAY ${dayPad} · ${esc(dayObj.date)}</span>
        <span class="badge">${esc(dayObj.act.split(':')[0])}</span>
        ${drops.length > 1 ? `<span class="badge badge-live">×${drops.length} MULTI-DROP</span>` : ''}
      </div>
      ${dropTabsHtml}
      ${renderDropDossier(activeDrop, dayObj)}
    `;

    panel.querySelectorAll('.drop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDropId = btn.dataset.drop;
        renderDayInspector();
      });
    });

    wireInspectorActions(activeDrop);
  }

  function wireInspectorActions(drop) {
    document.getElementById('copyInstallBtn')?.addEventListener('click', () => {
      copyText(drop.installCmd, 'install command');
      if (typeof window.neonTrack === 'function') window.neonTrack('copy_install', drop.repoName || drop.slug);
    });
    document.getElementById('openLiveAppBtn')?.addEventListener('click', () => {
      if (typeof window.neonTrack === 'function') window.neonTrack('click_live_app', drop.slug || drop.id);
    });
    document.querySelector('#dayInspector a[href^="https://github.com"]')?.addEventListener('click', () => {
      if (typeof window.neonTrack === 'function') window.neonTrack('click_repo', drop.repoName || drop.slug);
    });
    document
      .getElementById('copyAssignBtn')
      ?.addEventListener('click', () => copyText(`npm run assign -- --slug ${drop.slug} --day <N> --ship`, 'assign command'));

    const openNote = (btnId) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('click', () => {
        state.selectedNoteId = btn.dataset.note;
        switchView('vault');
        renderVaultList();
        renderVaultReader();
      });
    };
    openNote('openShipLogBtn');
    openNote('openIdeaBtn');

    const openPack = (btnId) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('click', () => {
        state.selectedPackKey = btn.dataset.pack;
        state.activeSlideIndex = 0;
        switchView('social');
        renderSocialStudio();
      });
    };
    openPack('openDailyPackBtn');
    openPack('openDropPackBtn');
  }

  /* ---------- VIEW 2: OBSIDIAN SECOND BRAIN ---------- */
  function resolveWikilink(target) {
    const clean = target.trim().replace(/\.md$/, '');
    const exact = DATA.vault.find((n) => n.id.toLowerCase() === clean.toLowerCase());
    if (exact) return exact;
    return DATA.vault.find((n) => n.id.toLowerCase().endsWith(`/${clean.toLowerCase()}`));
  }

  function renderMarkdown(md) {
    const codeBlocks = [];
    let text = md.replace(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code class="lang-${esc(lang)}">${esc(code.trimEnd())}</code></pre>`);
      return `@@CODEBLOCK_${idx}@@`;
    });

    const lines = text.split(/\r?\n/);
    const out = [];
    let inList = null;
    let inTable = false;

    function formatInline(str) {
      let s = esc(str);
      s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
        const label = alias || target;
        return `<a class="wikilink" data-wiki="${esc(target)}">${esc(label)}</a>`;
      });
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a class="wikilink" href="$2" target="_blank" rel="noreferrer">$1 ↗</a>');
      return s;
    }

    function closeList() {
      if (inList) {
        out.push(`</${inList}>`);
        inList = null;
      }
    }
    function closeTable() {
      if (inTable) {
        out.push('</tbody></table>');
        inTable = false;
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        closeList();
        closeTable();
        continue;
      }
      if (/^@@CODEBLOCK_\d+@@$/.test(trimmed)) {
        closeList();
        closeTable();
        out.push(trimmed);
        continue;
      }
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        closeList();
        const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
        const nextLine = (lines[i + 1] || '').trim();
        if (!inTable && /^\|[\s:|-]+\|$/.test(nextLine)) {
          out.push('<table><thead><tr>' + cells.map((c) => `<th>${formatInline(c)}</th>`).join('') + '</tr></thead><tbody>');
          inTable = true;
          i++;
        } else if (inTable) {
          out.push('<tr>' + cells.map((c) => `<td>${formatInline(c)}</td>`).join('') + '</tr>');
        }
        continue;
      }
      closeTable();

      const h = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (h) {
        closeList();
        out.push(`<h${h[1].length}>${formatInline(h[2])}</h${h[1].length}>`);
        continue;
      }
      if (trimmed.startsWith('> ')) {
        closeList();
        out.push(`<blockquote>${formatInline(trimmed.slice(2))}</blockquote>`);
        continue;
      }
      const ul = trimmed.match(/^[-*]\s+(.+)$/);
      if (ul) {
        if (inList !== 'ul') {
          closeList();
          out.push('<ul>');
          inList = 'ul';
        }
        out.push(`<li>${formatInline(ul[1])}</li>`);
        continue;
      }
      const ol = trimmed.match(/^\d+\.\s+(.+)$/);
      if (ol) {
        if (inList !== 'ol') {
          closeList();
          out.push('<ol>');
          inList = 'ol';
        }
        out.push(`<li>${formatInline(ol[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }

    closeList();
    closeTable();
    let html = out.join('\n');
    codeBlocks.forEach((block, idx) => {
      html = html.replace(`@@CODEBLOCK_${idx}@@`, block);
    });
    return html;
  }

  function renderVaultFilters() {
    const folders = ['all', 'root', 'ideas', 'patterns', 'ship-logs', 'signals'];
    const labels = { all: 'All', root: 'Core', ideas: 'Ideas', patterns: 'Patterns', 'ship-logs': 'Ship Logs', signals: 'Signals' };
    const container = document.getElementById('vaultFilters');
    container.innerHTML = folders
      .map((f) => `<button class="filter-pill ${state.vaultFolder === f ? 'active' : ''}" data-folder="${f}">${labels[f]}</button>`)
      .join('');

    container.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.vaultFolder = btn.dataset.folder;
        renderVaultFilters();
        renderVaultList();
      });
    });
  }

  function renderVaultList() {
    const listEl = document.getElementById('vaultList');
    const q = state.vaultSearch.trim().toLowerCase();
    const notes = DATA.vault.filter((n) => {
      const folderOk = state.vaultFolder === 'all' || n.folder === state.vaultFolder;
      const searchOk =
        !q || n.title.toLowerCase().includes(q) || n.id.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
      return folderOk && searchOk;
    });

    listEl.innerHTML = notes
      .map(
        (n) => `
        <button class="vault-item ${n.id === state.selectedNoteId ? 'active' : ''}" data-id="${esc(n.id)}">
          <div class="vault-item-title">${esc(n.title)}</div>
          <div class="vault-item-meta">
            <span>${esc(n.path)}</span>
            <span>${n.lines} ln</span>
          </div>
        </button>
      `
      )
      .join('');

    listEl.querySelectorAll('.vault-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNoteId = btn.dataset.id;
        renderVaultList();
        renderVaultReader();
      });
    });
  }

  function renderVaultReader() {
    const reader = document.getElementById('vaultReader');
    const note = DATA.vault.find((n) => n.id === state.selectedNoteId) || DATA.vault[0];
    if (!note) return;

    const backlinks = DATA.vault.filter(
      (other) =>
        other.id !== note.id &&
        other.wikilinks.some((wl) => {
          const target = resolveWikilink(wl);
          return target && target.id === note.id;
        })
    );

    const tags = Array.isArray(note.meta.tags) ? note.meta.tags : [];

    reader.innerHTML = `
      <div class="vault-meta-bar">
        <div class="inspector-badges">
          <span class="badge badge-live">${esc(note.path)}</span>
          ${note.meta.status ? `<span class="badge">${esc(note.meta.status)}</span>` : ''}
          ${tags.slice(0, 4).map((t) => `<span class="badge">#${esc(t)}</span>`).join('')}
        </div>
        <span class="mono-dim">${note.words} words · ${note.lines} lines</span>
      </div>

      <div class="md-body">${renderMarkdown(note.body)}</div>

      <div class="backlinks-box">
        <div class="section-eyebrow" style="margin-bottom:8px;">OBSIDIAN BACKLINKS (${backlinks.length})</div>
        <div class="action-row">
          ${
            backlinks.length
              ? backlinks.map((b) => `<button class="filter-pill backlink-btn" data-id="${esc(b.id)}">[[${esc(b.id)}]]</button>`).join('')
              : '<span class="mono-dim">No incoming wikilinks yet.</span>'
          }
        </div>
      </div>
    `;

    reader.querySelectorAll('.wikilink[data-wiki]').forEach((a) => {
      a.addEventListener('click', () => {
        const target = resolveWikilink(a.dataset.wiki);
        if (target) {
          state.selectedNoteId = target.id;
          renderVaultList();
          renderVaultReader();
        } else {
          showToast(`Note [[${a.dataset.wiki}]] not created yet`);
        }
      });
    });

    reader.querySelectorAll('.backlink-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNoteId = btn.dataset.id;
        renderVaultList();
        renderVaultReader();
      });
    });
  }

  /* ---------- VIEW 3: SOCIAL PACK STUDIO (DAILY ROLLUPS + PER-DROP SPOTLIGHTS) ---------- */
  function renderSocialStudio() {
    const select = document.getElementById('socialPackSelect');
    const studio = document.getElementById('socialStudio');
    const packKeys = Object.keys(DATA.socialPacks || {}).sort();

    if (!packKeys.length) {
      select.innerHTML = '<option>No packs yet</option>';
      studio.innerHTML =
        '<div class="social-card"><p class="inspector-tagline">Run <code>npm run social -- --day 1</code> or <code>--drop &lt;slug&gt;</code> then <code>npm run sync</code>.</p></div>';
      return;
    }

    if (!DATA.socialPacks[state.selectedPackKey]) {
      state.selectedPackKey = packKeys[0];
    }

    select.innerHTML = packKeys
      .map((key) => {
        const p = DATA.socialPacks[key];
        return `<option value="${esc(key)}" ${key === state.selectedPackKey ? 'selected' : ''}>${esc(p.label)}</option>`;
      })
      .join('');

    const pack = DATA.socialPacks[state.selectedPackKey];
    const liMeta = pack.meta?.linkedin || { hookChars: 0, limit: 210, passesFold: true };
    const xMeta = pack.meta?.x || { tweetCount: pack.xThread.length, tweet1CleanOfUrls: true };

    document.getElementById('packModeBadge').textContent =
      pack.mode === 'drop' ? 'PER-DROP SPOTLIGHT' : 'DAILY ROLLUP';
    document.getElementById('approvalBadge').textContent = (pack.meta?.approvalStatus || 'pending_approval')
      .replace(/_/g, ' ')
      .toUpperCase();

    const liLines = (pack.linkedin || '').split('\n');
    const aboveFold = liLines.slice(0, 2).join('\n');
    const belowFold = liLines.slice(2).join('\n').trimStart();
    const activeSlide = pack.slides[state.activeSlideIndex] || pack.slides[0] || '';

    studio.innerHTML = `
      <section class="social-card">
        <div class="social-card-head">
          <div>
            <div class="section-eyebrow">LINKEDIN POST</div>
            <h3 class="section-title">Fold-Checked Copy</h3>
          </div>
          <span class="fold-meter">${liMeta.passesFold ? '✓' : '!'} ${liMeta.hookChars}/${liMeta.limit} fold</span>
        </div>

        <div class="post-preview"><div>${esc(aboveFold)}</div><div class="fold-divider">...more fold cutoff</div><div>${esc(belowFold)}</div></div>

        <div class="action-row">
          <button class="btn" id="copyLiPost">Copy LinkedIn Post</button>
          <button class="btn btn-ghost" id="copyLiComment">Copy 1st Comment</button>
        </div>

        ${
          pack.heroImage
            ? `
          <div>
            <div class="section-eyebrow" style="margin:6px 0 8px;">1200×628 HERO CARD</div>
            <img src="./${esc(pack.heroImage)}" alt="LinkedIn / X Hero Card" class="hero-preview" />
          </div>
        `
            : ''
        }
      </section>

      <section class="social-card">
        <div class="social-card-head">
          <div>
            <div class="section-eyebrow">X / TWITTER THREAD</div>
            <h3 class="section-title">${xMeta.tweetCount} Tweets</h3>
          </div>
          <span class="fold-meter">${xMeta.tweet1CleanOfUrls ? '✓ Tweet 1 URL-free' : '! URL in Tweet 1'}</span>
        </div>

        <div class="tweet-stack">
          ${pack.xThread
            .map(
              (t, i) => `
            <div class="tweet-card">
              <div class="tweet-meta">
                <span>TWEET ${t.index} / ${pack.xThread.length}</span>
                <span>${t.chars}/280 ${t.withinLimit ? '✓' : '✗'} ${t.hasUrl ? '· LINK' : ''}</span>
              </div>
              <div class="tweet-body">${esc(t.text)}</div>
              <div>
                <button class="filter-pill copy-tweet-btn" data-idx="${i}">Copy Tweet ${t.index}</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="action-row">
          <button class="btn" id="copyFullThread">Copy Full Thread</button>
        </div>
      </section>

      <section class="social-card">
        <div class="social-card-head">
          <div>
            <div class="section-eyebrow">INSTAGRAM CAROUSEL</div>
            <h3 class="section-title">1080×1350 Neon Slides (${pack.slides.length})</h3>
          </div>
          <span class="fold-meter">Slide ${state.activeSlideIndex + 1} / ${pack.slides.length || 1}</span>
        </div>

        ${
          activeSlide
            ? `
          <div class="carousel-stage">
            <img id="activeSlideImg" src="./${esc(activeSlide)}" alt="Instagram Slide ${state.activeSlideIndex + 1}" />
          </div>
          <div class="carousel-thumbs">
            ${pack.slides
              .map(
                (src, idx) => `
              <button class="thumb-btn ${idx === state.activeSlideIndex ? 'active' : ''}" data-slide="${idx}" aria-label="Slide ${idx + 1}">
                <img src="./${esc(src)}" alt="Slide ${idx + 1} thumbnail" />
              </button>
            `
              )
              .join('')}
          </div>
        `
            : '<p class="inspector-tagline">No rendered slides yet.</p>'
        }

        <div class="post-preview" style="max-height:180px;">${esc(pack.instagramCaption)}</div>
        <div class="action-row">
          <button class="btn" id="copyIgCaption">Copy IG Caption</button>
        </div>
      </section>
    `;

    document.getElementById('copyLiPost')?.addEventListener('click', () => copyText(pack.linkedin, 'LinkedIn post'));
    document
      .getElementById('copyLiComment')
      ?.addEventListener('click', () => copyText(pack.linkedinFirstComment, 'LinkedIn first comment'));
    document.getElementById('copyFullThread')?.addEventListener('click', () =>
      copyText(
        pack.xThread.map((t) => `[${t.index}/${pack.xThread.length}]\n${t.text}`).join('\n\n---\n\n'),
        'full X thread'
      )
    );
    document
      .getElementById('copyIgCaption')
      ?.addEventListener('click', () => copyText(pack.instagramCaption, 'Instagram caption'));

    studio.querySelectorAll('.copy-tweet-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = pack.xThread[Number(btn.dataset.idx)];
        if (t) copyText(t.text, `Tweet ${t.index}`);
      });
    });

    studio.querySelectorAll('.thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeSlideIndex = Number(btn.dataset.slide);
        renderSocialStudio();
      });
    });
  }

  /* ---------- VIEW 4: LIVE TELEMETRY ---------- */
  function formatRelTime(iso) {
    const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso || '')) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  function renderMetricBars(items, emptyMsg) {
    if (!items || !items.length) {
      return `<p class="mono-dim" style="margin-top:12px;">${esc(emptyMsg)}</p>`;
    }
    const maxVal = Math.max(1, ...items.map((x) => x.views || 0));
    return `
      <div class="metric-rows">
        ${items
          .map(
            (item) => `
          <div class="metric-row">
            <div class="metric-row-top">
              <span>${esc(item.name)}</span>
              <span style="color:var(--neon-core);">${item.views}${item.uniques !== undefined ? ` <span style="color:var(--text-muted);">(${item.uniques} uniq)</span>` : ''}</span>
            </div>
            <div class="metric-bar-rail">
              <div class="metric-bar-fill" style="width:${Math.max(6, Math.round((item.views / maxVal) * 100))}%"></div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function renderTelemetryView() {
    const container = document.getElementById('telemetryContent');
    const data = state.telemetryData;
    const trackerOrigin = location.origin.startsWith('http')
      ? location.origin
      : 'https://neon-mission-control-162693327679.us-west1.run.app';
    const snippet = `<script src="${trackerOrigin}/t.js" data-site="my-site-slug" defer></script>`;

    if (!data) {
      container.innerHTML = '<div class="grid-panel"><p class="mono-dim">Loading live telemetry...</p></div>';
      return;
    }

    if (data.error) {
      container.innerHTML = `<div class="grid-panel"><p class="inspector-tagline">Telemetry unavailable: ${esc(data.error)}</p></div>`;
      return;
    }

    const t = data.totals || {};

    container.innerHTML = `
      <div class="telemetry-kpis">
        <div class="kpi-card neon-border">
          <span class="t-label">ACTIVE NOW (15M)</span>
          <span class="kpi-value neon-text">${t.activeNow || 0}</span>
          <span class="mono-dim">Backend: ${esc(data.storage || 'firestore')}</span>
        </div>
        <div class="kpi-card">
          <span class="t-label">PAGEVIEWS (${esc(data.window).toUpperCase()})</span>
          <span class="kpi-value">${t.totalViews || 0}</span>
          <span class="mono-dim">${t.totalEvents || 0} total events</span>
        </div>
        <div class="kpi-card">
          <span class="t-label">UNIQUE VISITORS</span>
          <span class="kpi-value">${t.uniqueVisitors || 0}</span>
          <span class="mono-dim">Daily rotating hash (no raw IP)</span>
        </div>
        <div class="kpi-card">
          <span class="t-label">REPO CLICKS / INSTALLS</span>
          <span class="kpi-value">${(t.repoClicks || 0) + (t.installCopies || 0)}</span>
          <span class="mono-dim">${t.repoClicks || 0} repo · ${t.installCopies || 0} install copy</span>
        </div>
      </div>

      <div class="telemetry-panels">
        <section class="social-card">
          <div class="section-eyebrow">SITES REPORTING IN</div>
          <h3 class="section-title">Traffic by Site</h3>
          ${renderMetricBars(data.bySite, 'No site visits recorded in this window yet.')}
        </section>

        <section class="social-card">
          <div class="section-eyebrow">TRAFFIC SOURCES</div>
          <h3 class="section-title">Referrers &amp; UTMs</h3>
          ${renderMetricBars(data.byReferrer, 'No referrers recorded yet.')}
        </section>

        <section class="social-card">
          <div class="section-eyebrow">AUDIENCE PROFILE</div>
          <h3 class="section-title">Locations &amp; Devices</h3>
          ${renderMetricBars(data.byLocation, 'No location data yet.')}
          <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border-subtle);">
            <div class="section-eyebrow">DEVICES</div>
            ${renderMetricBars(data.byDevice, 'No device data yet.')}
          </div>
        </section>
      </div>

      <section class="grid-panel" style="margin-bottom:20px;">
        <div class="panel-header compact">
          <div>
            <div class="section-eyebrow">UNIVERSAL 1-LINE DROP-IN TRACKER</div>
            <h3 class="section-title">Add Any Neon Christmas Site in 2 Seconds</h3>
          </div>
          <button class="btn" id="copyTrackerSnippetBtn">Copy Snippet</button>
        </div>
        <div class="cmd-box">
          <code>${esc(snippet)}</code>
        </div>
      </section>

      <section class="grid-panel">
        <div class="panel-header compact">
          <div>
            <div class="section-eyebrow">LIVE PULSE</div>
            <h3 class="section-title">Recent Anonymized Visits (${(data.recentFeed || []).length})</h3>
          </div>
          <span class="mono-dim">Updated ${new Date(data.generatedAt).toLocaleTimeString()}</span>
        </div>
        ${
          data.recentFeed && data.recentFeed.length
            ? `
          <div style="overflow-x:auto;">
            <table class="feed-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Site</th>
                  <th>Event</th>
                  <th>Path / Label</th>
                  <th>Source</th>
                  <th>Location</th>
                  <th>Device</th>
                </tr>
              </thead>
              <tbody>
                ${data.recentFeed
                  .map(
                    (ev) => `
                  <tr>
                    <td>${esc(formatRelTime(ev.ts))}</td>
                    <td style="color:var(--neon-core);">${esc(ev.site)}</td>
                    <td>${esc(ev.event)}</td>
                    <td>${esc(ev.label || ev.path)}</td>
                    <td>${esc(ev.referrer)}</td>
                    <td>${esc(ev.location)}</td>
                    <td>${esc(ev.device)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
            : '<p class="mono-dim">Waiting for the first tracked visit...</p>'
        }
      </section>
    `;

    document
      .getElementById('copyTrackerSnippetBtn')
      ?.addEventListener('click', () => copyText(snippet, 'universal tracking snippet'));
  }

  async function loadTelemetry() {
    try {
      const res = await fetch(`/api/telemetry?window=${encodeURIComponent(state.telemetryWindow)}`, {
        cache: 'no-store'
      });
      state.telemetryData = await res.json();
    } catch (err) {
      state.telemetryData = { error: err.message };
    }
    renderTelemetryView();
  }

  /* ---------- GLOBAL EVENTS ---------- */
  document.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('#actFilters .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.actFilter = btn.dataset.act;
      document.querySelectorAll('#actFilters .filter-pill').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      renderNodeGrid();
    });
  });

  document.getElementById('vaultSearch').addEventListener('input', (e) => {
    state.vaultSearch = e.target.value;
    renderVaultList();
  });

  document.getElementById('socialPackSelect').addEventListener('change', (e) => {
    state.selectedPackKey = e.target.value;
    state.activeSlideIndex = 0;
    renderSocialStudio();
  });

  document.querySelectorAll('#telemetryWindowFilters .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.telemetryWindow = btn.dataset.window;
      document.querySelectorAll('#telemetryWindowFilters .filter-pill').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      loadTelemetry();
    });
  });

  document.getElementById('refreshTelemetryBtn')?.addEventListener('click', () => loadTelemetry());

  async function mergeAutoDiscoveredDrops() {
    if (!location.origin.startsWith('http')) return;
    try {
      const res = await fetch('/api/discover', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      let added = 0;

      for (const d of data.drops || []) {
        const existing =
          dropsById.get(d.id) ||
          (DATA.registry.drops || []).find(
            (x) =>
              x.slug === d.slug ||
              x.repoName === d.repoName ||
              (d.liveUrl && x.liveUrl && x.liveUrl === d.liveUrl)
          );

        if (existing) {
          if (d.liveUrl && !existing.liveUrl) existing.liveUrl = d.liveUrl;
          if (d.repoUrl && !existing.repoUrl) existing.repoUrl = d.repoUrl;
          continue;
        }

        DATA.registry.drops.push(d);
        dropsById.set(d.id, d);
        const dayObj = DATA.registry.days.find((x) => x.day === d.day);
        if (dayObj && !dayObj.dropIds.includes(d.id)) {
          dayObj.dropIds.push(d.id);
          dayObj.status = 'shipped';
        }
        added++;
      }

      if (added > 0) {
        DATA.stats.litDaysCount = DATA.registry.days.filter((x) => x.status === 'shipped').length;
        DATA.stats.shippedDropsCount = DATA.registry.drops.filter((x) => x.status === 'shipped').length;
        DATA.stats.percent = Math.round((DATA.stats.litDaysCount / DATA.registry.days.length) * 100);
        renderTelemetry();
        renderNodeGrid();
        renderDayInspector();
        showToast(`Auto-discovered ${added} new live drop${added === 1 ? '' : 's'}`);
      }
    } catch {
      // Offline / static file:// fallback
    }
  }

  renderTelemetry();
  renderNodeGrid();
  renderBankedPanel();
  renderDayInspector();
  renderVaultFilters();
  renderVaultList();
  renderVaultReader();
  renderSocialStudio();
  mergeAutoDiscoveredDrops();
})();
