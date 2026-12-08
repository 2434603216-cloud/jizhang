/**
 * 记账 · 界面层
 * 原生 DOM + 事件委托，无框架、无构建步骤。
 */
import {
  CATEGORIES, PALETTE, APP_VERSION,
  addEntry, updateEntry, deleteEntry, getEntry, clearAll,
  allEntries, byMonth, dayGroups, monthStats, categoryBreakdown, trend,
  exportJSON, importJSON, load,
  todayISO, todayMonth, shiftMonthKey, monthLabel, dayLabel,
  fmtMoney, parseAmountToCents, categoryOf
} from './store.js';

const $ = (sel, root = document) => root.querySelector(sel);

const state = {
  view: 'list',
  month: todayMonth(),
  statsMonth: todayMonth(),
  firstName: true,
  draft: { type: 'expense', category: 'food', amount: '', date: todayISO(), note: '' },
  editingId: null
};


/* ---------------- 线性图标（与底部工具栏同一风格） ---------------- */
const ICON_PATHS = {
  receipt: '<path d="M6 3h12v16.2l-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7z"/><path d="M9 7.5h6M9 11h4.5"/>',
  download: '<path d="M12 4v10.5"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
  upload: '<path d="M12 15.5V5"/><path d="M8 8.5l4-4 4 4"/><path d="M5 19h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.9 12.2h9.2L17.5 7"/>',
  home: '<path d="M4 10.8 12 4l8 6.8V20H4z"/><path d="M10 20v-5h4v5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.9h.01"/>'
};
function icon(name, size = 22) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

/* ---------------- 轻提示 ---------------- */
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
}

/* ---------------- 顶栏 / 导航 ---------------- */
function renderChrome() {
  const titles = { list: 'Entries', stats: 'Stats', me: 'Me' };
  $('#topbarTitle').textContent = titles[state.view];
  $('#view-list').hidden = state.view !== 'list';
  $('#view-stats').hidden = state.view !== 'stats';
  $('#view-me').hidden = state.view !== 'me';
  $('#fab').hidden = state.view === 'me';
  for (const btn of document.querySelectorAll('.tab')) {
    btn.classList.toggle('is-active', btn.dataset.view === state.view);
  }
}

/* ---------------- 明细 ---------------- */
function entryRow(e) {
  const cat = categoryOf(e.type, e.category);
  const income = e.type === 'income';
  return `
    <button class="entry" type="button" data-id="${esc(e.id)}">
      <span class="entry-emoji">${cat.emoji}</span>
      <span class="entry-main">
        <span class="entry-name">${esc(cat.name)}</span>
        ${e.note ? `<span class="entry-note">${esc(e.note)}</span>` : ''}
      </span>
      <span class="entry-amount ${income ? 'income' : 'expense'}">${income ? '+' : '-'}${fmtMoney(e.amountCents)}</span>
    </button>`;
}

function renderList() {
  const { income, expense, balance } = monthStats(state.month);
  const groups = dayGroups(state.month);
  const canNext = state.month < todayMonth();

  const head = `
    <div class="monthbar">
      <button class="month-nav-btn" type="button" data-nav="prev" aria-label="Previous month">‹</button>
      <div class="month-label">${monthLabel(state.month)}</div>
      <button class="month-nav-btn" type="button" data-nav="next" aria-label="Next month" ${canNext ? '' : 'disabled'}>›</button>
    </div>
    <div class="card summary">
      <div class="summary-cell">
        <div class="summary-k">Income</div>
        <div class="summary-v income">${fmtMoney(income)}</div>
      </div>
      <div class="summary-cell">
        <div class="summary-k">Expense</div>
        <div class="summary-v expense">${fmtMoney(expense)}</div>
      </div>
      <div class="summary-cell">
        <div class="summary-k">Net</div>
        <div class="summary-v">${fmtMoney(balance)}</div>
      </div>
    </div>`;

  if (groups.length === 0) {
    $('#view-list').innerHTML = head + `
      <div class="empty">
        <span class="empty-icon">${icon('receipt', 44)}</span>
        <div class="empty-title">No entries this month</div>
        <div class="empty-sub">Tap ＋ at the bottom left to add one<br>Income and expense, stored only on this phone</div>
      </div>`;
    bindListNav();
    return;
  }

  const body = groups.map((g) => `
    <div class="day-group">
      <div class="day-head">
        <span>${dayLabel(g.date)}</span>
        <span class="day-sum">${g.expense ? `Spent ${fmtMoney(g.expense)}` : ''}${g.expense && g.income ? ' · ' : ''}${g.income ? `Received ${fmtMoney(g.income)}` : ''}</span>
      </div>
      <div class="entry-list">${g.items.map(entryRow).join('')}</div>
    </div>`).join('');

  $('#view-list').innerHTML = head + body;
  bindListNav();
}

function bindListNav() {
  for (const btn of document.querySelectorAll('#view-list [data-nav]')) {
    btn.addEventListener('click', () => {
      const delta = btn.dataset.nav === 'prev' ? -1 : 1;
      const next = shiftMonthKey(state.month, delta);
      if (next > todayMonth()) return;
      state.month = next;
      renderList();
    });
  }
}

/* ---------------- 统计 ---------------- */
function donutSVG(breakdown) {
  const R = 70;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const rings = breakdown.items.map((item, i) => {
    const len = Math.max(item.pct * C, 0);
    const color = PALETTE[i % PALETTE.length];
    const dash = `${len} ${Math.max(C - len, 0)}`;
    const html = `<circle cx="84" cy="84" r="${R}" style="stroke:${color}"
      stroke-dasharray="${dash}" stroke-dashoffset="${-offset}"></circle>`;
    offset += len;
    return html;
  }).join('');

  const has = breakdown.items.length > 0;
  return `
    <svg class="donut" viewBox="0 0 168 168" role="img" aria-label="Share by category">
      <circle cx="84" cy="84" r="${R}" stroke="var(--sep)"></circle>
      ${has ? rings : ''}
    </svg>`;
}

function renderStats() {
  const { income, expense, balance } = monthStats(state.statsMonth);
  const bd = categoryBreakdown(state.statsMonth, 'expense');
  const canNext = state.statsMonth < todayMonth();
  const rows = bd.items.slice(0, 9).map((item, i) => `
    <div class="legend-row">
      <span class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
      <span class="legend-name">${item.emoji} ${esc(item.name)}</span>
      <span class="legend-pct">${Math.round(item.pct * 100)}%</span>
      <span class="legend-amt">${fmtMoney(item.amount)}</span>
    </div>`).join('');

  const tr = trend(6, state.statsMonth);
  const max = Math.max(...tr.map((t) => t.expense), 1);
  const bars = tr.map((t) => {
    const h = Math.max(Math.round((t.expense / max) * 92), t.expense ? 6 : 3);
    return `
    <div class="trend-col ${t.month === state.statsMonth ? 'is-current' : ''}">
      <div class="trend-bar" style="height:${h}px"></div>
      <div class="trend-label">${t.label}</div>
    </div>`;
  }).join('');

  $('#view-stats').innerHTML = `
    <div class="monthbar">
      <button class="month-nav-btn" type="button" data-nav="prev" aria-label="Previous month">‹</button>
      <div class="month-label">${monthLabel(state.statsMonth)}</div>
      <button class="month-nav-btn" type="button" data-nav="next" aria-label="Next month" ${canNext ? '' : 'disabled'}>›</button>
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">Spending by category</span>
        <span class="stats-total">Total ${fmtMoney(expense)}</span>
      </div>
      ${bd.items.length === 0 ? `
        <div class="empty" style="padding:32px 0 28px">
          <div class="empty-title">No spending yet</div>
          <div class="empty-sub">Add a few entries to see the breakdown</div>
        </div>` : `
        <div class="donut-wrap">${donutSVG(bd)}</div>
        <div class="legend">${rows}</div>`}
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">Income &amp; expense</span>
        <span class="stats-total">Net ${fmtMoney(balance)}</span>
      </div>
      <div class="legend">
        <div class="legend-row">
          <span class="legend-dot" style="background:var(--income)"></span>
          <span class="legend-name">Income</span>
          <span class="legend-amt" style="color:var(--income)">+${fmtMoney(income)}</span>
        </div>
        <div class="legend-row">
          <span class="legend-dot" style="background:var(--expense)"></span>
          <span class="legend-name">Expense</span>
          <span class="legend-amt" style="color:var(--expense)">-${fmtMoney(expense)}</span>
        </div>
      </div>
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">Spending, last 6 months</span>
      </div>
      <div class="trend">${bars}</div>
    </div>`;

  for (const btn of document.querySelectorAll('#view-stats [data-nav]')) {
    btn.addEventListener('click', () => {
      const delta = btn.dataset.nav === 'prev' ? -1 : 1;
      const next = shiftMonthKey(state.statsMonth, delta);
      if (next > todayMonth()) return;
      state.statsMonth = next;
      renderStats();
    });
  }
}

/* ---------------- 我的 ---------------- */
function renderMe() {
  const total = allEntries().length;
  $('#view-me').innerHTML = `
    <div class="group-title">Data</div>
    <div class="setting-group">
      <button class="setting-row" type="button" data-action="export">
        <span class="setting-icon">${icon('download', 20)}</span>
        <span class="setting-label">Export backup</span>
        <span class="setting-value">JSON</span>
      </button>
      <button class="setting-row" type="button" data-action="import">
        <span class="setting-icon">${icon('upload', 20)}</span>
        <span class="setting-label">Import backup</span>
        <span class="setting-value">Merge</span>
      </button>
      <button class="setting-row danger" type="button" data-action="clear">
        <span class="setting-icon">${icon('trash', 20)}</span>
        <span class="setting-label">Clear all entries</span>
        <span class="setting-value">${total} entries</span>
      </button>
    </div>

    <div class="group-title">About</div>
    <div class="setting-group">
      <div class="setting-row">
        <span class="setting-icon">${icon('home', 20)}</span>
        <span class="setting-label">Add to Home Screen</span>
        <span class="setting-value">Safari share menu</span>
      </div>
      <div class="setting-row">
        <span class="setting-icon">${icon('lock', 20)}</span>
        <span class="setting-label">Storage</span>
        <span class="setting-value">This device</span>
      </div>
      <div class="setting-row">
        <span class="setting-icon">${icon('info', 20)}</span>
        <span class="setting-label">Version</span>
        <span class="setting-value">${APP_VERSION}</span>
      </div>
    </div>

    <div class="card about-box">
      Everything is kept in this browser only — nothing is uploaded anywhere.
      Export a JSON backup before switching phones or clearing browser data.
    </div>`;
}

/* ---------------- 记一笔 / 编辑 ---------------- */
function formatDisplayAmount(str) {
  if (!str) return '0.00';
  if (str === '.') return '0.';
  const [i, d] = str.split('.');
  const intPart = (i || '0').replace(/^0+(?=\d)/, '');
  const pretty = Number(intPart || '0').toLocaleString('en-US');
  return d === undefined ? pretty : `${pretty}.${d}`;
}

function renderSheet() {
  const d = state.draft;
  $('#sheetTitle').textContent = state.editingId ? 'Edit entry' : 'New entry';
  $('#btnDelete').hidden = !state.editingId;
  $('#amountValue').textContent = formatDisplayAmount(d.amount);
  $('#fDate').value = d.date;
  $('#fNote').value = d.note;

  for (const btn of document.querySelectorAll('#typeSeg button')) {
    btn.classList.toggle('is-active', btn.dataset.type === d.type);
  }

  $('#catGrid').innerHTML = CATEGORIES[d.type].map((c) => `
    <button class="cat ${c.id === d.category ? 'is-active' : ''}" type="button" data-cat="${c.id}">
      <span class="cat-emoji">${c.emoji}</span><span>${c.name}</span>
    </button>`).join('');
}

function pressKey(key) {
  const cur = state.draft.amount;
  let next = cur;
  if (key === 'del') {
    next = cur.slice(0, -1);
  } else if (key === '.') {
    if (cur.includes('.')) return;
    next = cur === '' ? '0.' : `${cur}.`;
  } else {
    if (!/^\d$/.test(key)) return;
    if (cur.includes('.')) {
      const [, dec] = cur.split('.');
      if (dec.length >= 2) return;
    } else {
      const intPart = cur.replace(/^0+(?=\d)/, '');
      if (intPart.length >= 9) return;
    }
    next = cur === '0' ? key : cur + key;
  }
  state.draft.amount = next;
  $('#amountValue').textContent = formatDisplayAmount(next);
}

function openSheet(entry) {
  if (entry) {
    state.editingId = entry.id;
    state.draft = {
      type: entry.type,
      category: entry.category,
      amount: (entry.amountCents / 100).toFixed(2),
      date: entry.date,
      note: entry.note || ''
    };
  } else {
    state.editingId = null;
    state.draft = {
      type: 'expense',
      category: CATEGORIES.expense[0].id,
      amount: '',
      date: state.month === todayMonth() ? todayISO() : `${state.month}-01`,
      note: ''
    };
  }
  renderSheet();
  const sheet = $('#sheet');
  sheet.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('open'));
}

function closeSheet() {
  const sheet = $('#sheet');
  sheet.classList.remove('open');
  setTimeout(() => {
    sheet.hidden = true;
    state.editingId = null;
  }, 280);
}

function saveSheet() {
  const d = state.draft;
  const cents = parseAmountToCents(d.amount);
  if (cents <= 0) {
    toast('Enter an amount first');
    return;
  }
  try {
    if (state.editingId) {
      updateEntry(state.editingId, {
        type: d.type, amountCents: cents, category: d.category, note: d.note.trim(), date: d.date
      });
    } else {
      addEntry({
        type: d.type, amountCents: cents, category: d.category, note: d.note.trim(), date: d.date
      });
    }
  } catch (err) {
    toast(err.message || 'Could not save');
    return;
  }
  state.month = d.date.slice(0, 7);
  closeSheet();
  renderList();
  if (state.view === 'stats') renderStats();
  toast(state.editingId ? 'Updated' : 'Saved');
}

/* ---------------- 数据操作 ---------------- */
async function doExport() {
  const text = exportJSON();
  const stamp = todayISO().replace(/-/g, '');
  const name = `ledger-backup-${stamp}.json`;
  try {
    // iOS 上「分享文件」比 a[download] 可靠，优先用系统分享面板
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      toast('Backup created');
      return;
    }
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Backup created');
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    toast('Export failed — try a desktop browser');
  }
}

function doImport() {
  $('#importFile').value = '';
  $('#importFile').click();
}

function handleImportFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const added = importJSON(String(reader.result || ''));
      renderMe();
      renderList();
      renderStats();
      toast(added > 0 ? `Imported ${added} entries` : 'Nothing new to import');
    } catch (err) {
      toast(err.message || 'Import failed');
    }
  };
  reader.onerror = () => toast('Could not read the file');
  reader.readAsText(file);
}

/* ---------------- 事件 ---------------- */
function initEvents() {
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) {
      state.view = tab.dataset.view;
      renderChrome();
      if (state.view === 'list') renderList();
      if (state.view === 'stats') renderStats();
      if (state.view === 'me') renderMe();
      return;
    }

    if (e.target.closest('#fab')) {
      openSheet(null);
      return;
    }

    if (e.target.closest('#btnCancel') || e.target.closest('[data-close]')) {
      closeSheet();
      return;
    }

    if (e.target.closest('#btnSave')) {
      saveSheet();
      return;
    }

    if (e.target.closest('#btnDelete')) {
      const ok = globalThis.confirm?.('Delete this entry?');
      if (!ok || !state.editingId) return;
      deleteEntry(state.editingId);
      closeSheet();
      renderList();
      renderStats();
      toast('Deleted');
      return;
    }

    const typeBtn = e.target.closest('#typeSeg button');
    if (typeBtn) {
      const type = typeBtn.dataset.type;
      if (state.draft.type !== type) {
        state.draft.type = type;
        state.draft.category = CATEGORIES[type][0].id;
        renderSheet();
      }
      return;
    }

    const catBtn = e.target.closest('#catGrid .cat');
    if (catBtn) {
      state.draft.category = catBtn.dataset.cat;
      renderSheet();
      return;
    }

    const keyBtn = e.target.closest('#keypad button');
    if (keyBtn) {
      pressKey(keyBtn.dataset.key);
      return;
    }

    const row = e.target.closest('.entry[data-id]');
    if (row) {
      const entry = getEntry(row.dataset.id);
      if (entry) openSheet(entry);
      return;
    }

    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'export') return void doExport();
    if (action === 'import') return doImport();
    if (action === 'clear') {
      const ok = globalThis.confirm?.(`Delete all ${allEntries().length} entries? This can't be undone.`);
      if (!ok) return;
      clearAll();
      renderMe();
      renderList();
      renderStats();
      toast('Cleared');
    }
  });

  $('#fDate').addEventListener('change', (e) => {
    if (e.target.value) state.draft.date = e.target.value;
  });
  $('#fNote').addEventListener('input', (e) => { state.draft.note = e.target.value; });
  $('#importFile').addEventListener('change', (e) => handleImportFile(e.target.files?.[0]));

  // 桌面浏览器预览时可用键盘输入
  document.addEventListener('keydown', (e) => {
    if ($('#sheet').hidden) return;
    if (e.key === 'Escape') return closeSheet();
    if (e.key === 'Backspace') { e.preventDefault(); return pressKey('del'); }
    if (e.key === 'Enter') { e.preventDefault(); return saveSheet(); }
    if (/^\d$/.test(e.key) || e.key === '.') pressKey(e.key);
  });

  window.addEventListener('scroll', () => {
    $('#topbar').classList.toggle('is-scrolled', window.scrollY > 4);
  }, { passive: true });
}

/* ---------------- 启动 ---------------- */
function boot() {
  load();
  renderChrome();
  renderList();
  renderStats();
  renderMe();
  initEvents();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

boot();
