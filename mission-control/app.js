(function () {
  const DATA = window.NEON_HUB_DATA;
  if (!DATA) {
    document.body.innerHTML =
      '<div style="padding:48px;font-family:monospace;color:#FFF3D6">Missing mission-control/data/hub-data.js — run <code>npm run sync</code> first.</div>';
    return;
  }

  const state = {
    view: 'drops', // 'drops' | 'notes'
    vaultSearch: '',
    selectedNoteId: 'BACKLOG'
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
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Copied ${label}`);
  }

  function setView(nextView) {
    state.view = nextView;
    const isNotes = nextView === 'notes';
    document.getElementById('view-drops').classList.toggle('active', !isNotes);
    document.getElementById('view-notes').classList.toggle('active', isNotes);
    const toggleBtn = document.getElementById('notesToggleBtn');
    toggleBtn.textContent = isNotes ? '← Drops' : 'Notes';
    toggleBtn.classList.toggle('active', isNotes);
    if (isNotes) {
      renderNotesList();
      renderNoteReader();
    }
    window.neonTrack?.('view_switch', nextView);
  }

  function renderOverview() {
    const drops = DATA.registry.drops || [];
    const days = DATA.registry.days || [];
    const backlog = DATA.registry.backlog || [];

    const shipped = drops
      .filter((d) => d.status === 'shipped')
      .sort((a, b) => (b.day || 0) - (a.day || 0));
    const building = drops.filter((d) => d.status === 'building');
    const litDays = days.filter((d) => d.status === 'shipped').length;
    const totalDays = days.length || 25;
    const openDays = days.filter((d) => d.status === 'unlit').length;

    const statParts = [`✦ ${shipped.length} SHIPPED`];
    if (building.length) statParts.push(`◐ ${building.length} BUILDING`);
    if (backlog.length) statParts.push(`✧ ${backlog.length} QUEUED`);

    document.getElementById('progressStats').textContent = statParts.join('  ·  ');
    document.getElementById('progressDay').textContent = `DAY ${String(litDays).padStart(2, '0')} / ${totalDays}`;
    document.getElementById('progressFill').style.width = `${Math.max(4, Math.round((litDays / totalDays) * 100))}%`;

    // Building Now
    const buildingSection = document.getElementById('buildingSection');
    const buildingList = document.getElementById('buildingList');
    if (building.length > 0) {
      buildingSection.hidden = false;
      buildingList.innerHTML = building
        .map(
          (b) => `
          <div class="building-card">
            <div class="building-meta">
              <span class="pulse-dot" aria-hidden="true"></span>
              <span>${b.day ? `DAY ${String(b.day).padStart(2, '0')}` : 'IN PROGRESS'}</span>
              <span>·</span>
              <span>${esc(b.repoName)}</span>
            </div>
            <div class="building-title">${esc(b.title)}</div>
            <p class="building-desc">${esc(b.tagline)}</p>
          </div>
        `
        )
        .join('');
    } else {
      buildingSection.hidden = true;
    }

    // Shipped
    document.getElementById('shippedCount').textContent = `${shipped.length} live`;
    const grid = document.getElementById('shippedGrid');
    grid.innerHTML = shipped
      .map((d) => {
        const dayTag = d.day ? `DAY ${String(d.day).padStart(2, '0')}` : 'SHIPPED';
        const links = [];
        if (d.liveUrl) {
          links.push(
            `<a class="drop-link primary" href="${esc(d.liveUrl)}" target="_blank" rel="noreferrer" data-track-event="live_click" data-track-label="${esc(d.slug)}">Live ↗</a>`
          );
        }
        if (d.repoUrl) {
          links.push(
            `<a class="drop-link" href="${esc(d.repoUrl)}" target="_blank" rel="noreferrer" data-track-event="repo_click" data-track-label="${esc(d.slug)}">GitHub ↗</a>`
          );
        }
        if (d.installCmd) {
          links.push(
            `<button type="button" class="drop-link subtle" data-copy-install="${esc(d.installCmd)}" data-track-label="${esc(d.slug)}" title="Copy plugin install command">Copy install</button>`
          );
        }

        return `
          <article class="drop-card">
            <div class="drop-top">
              <span>${dayTag}</span>
              <span class="drop-spark">✦</span>
            </div>
            <h2 class="drop-title">${esc(d.title)}</h2>
            <p class="drop-desc">${esc(d.tagline)}</p>
            ${links.length ? `<div class="drop-links">${links.join('')}</div>` : ''}
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-copy-install]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.copyInstall;
        const slug = btn.dataset.trackLabel;
        copyText(cmd, `${slug} install command`);
        window.neonTrack?.('copy_install', slug);
      });
    });

    grid.querySelectorAll('[data-track-event]').forEach((a) => {
      a.addEventListener('click', () => {
        window.neonTrack?.(a.dataset.trackEvent, a.dataset.trackLabel);
      });
    });

    // True Backlog
    const backlogList = document.getElementById('backlogList');
    document.getElementById('backlogCount').textContent = backlog.length
      ? `${backlog.length} queued · ${openDays} open days`
      : `${openDays} open days left`;

    if (backlog.length === 0) {
      backlogList.innerHTML = `<p class="backlog-empty">Queue is open — ${openDays} open days left in December.</p>`;
    } else {
      backlogList.innerHTML = backlog
        .map(
          (item) => `
          <div class="backlog-row">
            <span class="backlog-spark">✧</span>
            <span class="backlog-title">${esc(item.title)}</span>
            ${item.note ? `<span class="backlog-note">— ${esc(item.note)}</span>` : ''}
          </div>
        `
        )
        .join('');
    }
  }

  /* ---------- QUIET NOTES READER ---------- */
  function renderMarkdown(md) {
    const lines = String(md || '').split(/\r?\n/);
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
    };

    const inline = (txt) =>
      esc(txt)
        .replace(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
          return `<button type="button" class="wiki-link" data-wiki="${esc(target.trim())}">${esc((label || target).trim())}</button>`;
        })
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1 ↗</a>');

    for (const raw of lines) {
      if (raw.startsWith('```')) {
        closeList();
        if (inCode) {
          out.push(`<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(raw);
        continue;
      }

      const trimmed = raw.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      if (/^---+$/.test(trimmed)) {
        closeList();
        continue;
      }
      if (trimmed.startsWith('|')) {
        closeList();
        continue;
      }
      const h = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (h) {
        closeList();
        out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
        continue;
      }
      if (trimmed.startsWith('>')) {
        closeList();
        out.push(`<blockquote>${inline(trimmed.replace(/^>\s?/, ''))}</blockquote>`);
        continue;
      }
      const li = trimmed.match(/^[-*]\s+(.+)$/);
      if (li) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        out.push(`<li>${inline(li[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${inline(trimmed)}</p>`);
    }
    closeList();
    return out.join('\n');
  }

  function getFilteredNotes() {
    const q = state.vaultSearch.trim().toLowerCase();
    return (DATA.vault || []).filter((n) => {
      if (!q) return true;
      return `${n.title} ${n.id} ${n.body}`.toLowerCase().includes(q);
    });
  }

  function renderNotesList() {
    const listEl = document.getElementById('vaultList');
    const notes = getFilteredNotes();
    if (!notes.some((n) => n.id === state.selectedNoteId) && notes[0]) {
      state.selectedNoteId = notes[0].id;
    }

    listEl.innerHTML = notes
      .map(
        (n) => `
        <button type="button" class="note-item ${n.id === state.selectedNoteId ? 'active' : ''}" data-note-id="${esc(n.id)}">
          ${esc(n.title)}
        </button>
      `
      )
      .join('');

    listEl.querySelectorAll('.note-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedNoteId = btn.dataset.noteId;
        renderNotesList();
        renderNoteReader();
      });
    });
  }

  function renderNoteReader() {
    const reader = document.getElementById('vaultReader');
    const note = (DATA.vault || []).find((n) => n.id === state.selectedNoteId) || DATA.vault?.[0];
    if (!note) {
      reader.innerHTML = '<p>No notes found.</p>';
      return;
    }
    reader.innerHTML = renderMarkdown(note.body);
    reader.querySelectorAll('.wiki-link').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.wiki.toLowerCase();
        const found = (DATA.vault || []).find(
          (n) => n.id.toLowerCase() === target || n.id.toLowerCase().endsWith(`/${target}`)
        );
        if (found) {
          state.selectedNoteId = found.id;
          renderNotesList();
          renderNoteReader();
        }
      });
    });
  }

  /* ---------- INIT ---------- */
  document.getElementById('notesToggleBtn').addEventListener('click', () => {
    setView(state.view === 'drops' ? 'notes' : 'drops');
  });

  document.getElementById('brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    setView('drops');
  });

  document.getElementById('vaultSearch').addEventListener('input', (e) => {
    state.vaultSearch = e.target.value;
    renderNotesList();
  });

  renderOverview();
})();
