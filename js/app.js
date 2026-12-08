/**
 * Ledger · 界面层
 * 原生 DOM + 事件委托，无框架、无构建步骤。
 */
import {
  CATEGORIES, PALETTE, APP_VERSION,
  addEntry, updateEntry, deleteEntry, getEntry, clearAll,
  allEntries, byMonth, dayGroups, monthStats, categoryBreakdown, trend,
  exportJSON, importJSON, load,
  todayISO, todayMonth, shiftMonthKey, monthLabel, dayLabel,
  fmtMoney, parseAmountToCents, categoryOf, categoryName
} from './store.js';
import { LANGS, getLang, setLang, t } from './i18n.js';

const $ = (sel, root = document) => root.querySelector(sel);

const state = {
  view: 'list',
  month: todayMonth(),
  statsMonth: todayMonth(),
  draft: { type: 'expense', category: 'food', amount: '', date: todayISO(), note: '' },
  editingId: null,
  noteOpen: false
};

/* ---------------- 线性图标（与底部工具栏同一风格） ---------------- */
const ICON_PATHS = {
  receipt: '<path d="M6 3h12v16.2l-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7z"/><path d="M9 7.5h6M9 11h4.5"/>',
  download: '<path d="M12 4v10.5"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
  upload: '<path d="M12 15.5V5"/><path d="M8 8.5l4-4 4 4"/><path d="M5 19h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.9 12.2h9.2L17.5 7"/>',
  home: '<path d="M4 10.8 12 4l8 6.8V20H4z"/><path d="M10 20v-5h4v5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.9h.01"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.6 2.5 2.6 14.5 0 17"/><path d="M12 3.5c-2.6 2.5-2.6 14.5 0 17"/>',
  eat: '<path d="M4 11.5h16a8 8 0 0 1-16 0z"/><path d="M8.6 7.6c0-1.3.9-1.5.9-2.8"/><path d="M13 7.6c0-1.3.9-1.5.9-2.8"/>',
  shop: '<path d="M5.2 8h13.6l-1.1 10.6a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8"/>',
  make: '<path d="M6.2 5h11.6a1.8 1.8 0 0 1 1.8 1.8v7.4H4.4V6.8A1.8 1.8 0 0 1 6.2 5z"/><path d="M2.8 14.2h18.4l-1.2 2.8a1.6 1.6 0 0 1-1.5 1H5.5a1.6 1.6 0 0 1-1.5-1z"/>',
  transit: '<path d="M12 2.8c.9 0 1.5.9 1.7 2.3l.6 3.2 5.9 3.4v1.9l-5.8-1.8-.5 4.3 2 1.5v1.6L12 18.1l-1.9-1.1v-1.6l2-1.5-.5-4.3-5.8 1.8v-1.9l5.9-3.4.6-3.2c.2-1.4.8-2.3 1.7-2.3z"/>',
  out: '<rect x="4.2" y="7.2" width="15.6" height="12.6" rx="2.6"/><path d="M9 7.2V5.4A1.6 1.6 0 0 1 10.6 3.8h2.8A1.6 1.6 0 0 1 15 5.4v1.8"/><path d="M9 7.2v12.6"/><path d="M15 7.2v12.6"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="12" rx="2.6"/><path d="M3.5 10.6h17"/><circle cx="16.6" cy="14.6" r="1.1"/>',
  gift: '<rect x="4" y="9.5" width="16" height="10.5" rx="2"/><path d="M4 13.6h16"/><path d="M12 9.5V20"/><path d="M12 9.5c-2.4 0-3.6-.9-3.6-2.2C8.4 6 9.3 5 10.5 5 12 5 12 7.2 12 9.5z"/><path d="M12 9.5c2.4 0 3.6-.9 3.6-2.2 0-1.3-.9-2.3-2.1-2.3C12 5 12 7.2 12 9.5z"/>',
  chart: '<path d="M4 19h16"/><path d="M7.5 19v-5"/><path d="M12 19V7.5"/><path d="M16.5 19v-8"/>',
  briefcase: '<rect x="3.5" y="8" width="17" height="11" rx="2.6"/><path d="M9 8V6.6A2.1 2.1 0 0 1 11.1 4.5h1.8A2.1 2.1 0 0 1 15 6.6V8"/>',
  spark: '<path d="M12 4.5l1.5 4.2 4.2 1.5-4.2 1.5L12 15.9l-1.5-4.2L6.3 10.2l4.2-1.5z"/><path d="M17.8 15.6l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/>'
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
  const titles = { list: t('tabEntries'), stats: t('tabStats'), me: t('tabMe') };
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
  const lang = getLang();
  const cat = categoryOf(e.type, e.category);
  const income = e.type === 'income';
  return `
    <button class="entry" type="button" data-id="${esc(e.id)}">
      <span class="entry-emoji">${icon(cat.icon, 20)}</span>
      <span class="entry-main">
        <span class="entry-name">${esc(categoryName(cat, lang))}</span>
        ${e.note ? `<span class="entry-note">${esc(e.note)}</span>` : ''}
      </span>
      <span class="entry-amount ${income ? 'income' : 'expense'}">${income ? '+' : '-'}${fmtMoney(e.amountCents)}</span>
    </button>`;
}

function renderList() {
  const lang = getLang();
  const { income, expense, balance } = monthStats(state.month);
  const groups = dayGroups(state.month);
  const canNext = state.month < todayMonth();

  const head = `
    <div class="monthbar">
      <button class="month-nav-btn" type="button" data-nav="prev" aria-label="${t('prevMonth')}">‹</button>
      <div class="month-label">${monthLabel(state.month, lang)}</div>
      <button class="month-nav-btn" type="button" data-nav="next" aria-label="${t('nextMonth')}" ${canNext ? '' : 'disabled'}>›</button>
    </div>
    <div class="card summary">
      <div class="summary-cell">
        <div class="summary-k">${t('income')}</div>
        <div class="summary-v income">${fmtMoney(income)}</div>
      </div>
      <div class="summary-cell">
        <div class="summary-k">${t('expense')}</div>
        <div class="summary-v expense">${fmtMoney(expense)}</div>
      </div>
      <div class="summary-cell">
        <div class="summary-k">${t('net')}</div>
        <div class="summary-v">${fmtMoney(balance)}</div>
      </div>
    </div>`;

  if (groups.length === 0) {
    $('#view-list').innerHTML = head + `
      <div class="empty">
        <span class="empty-icon">${icon('receipt', 44)}</span>
        <div class="empty-title">${t('noEntries')}</div>
      </div>`;
    bindListNav();
    return;
  }

  const body = groups.map((g) => `
    <div class="day-group">
      <div class="day-head">
        <span>${dayLabel(g.date, lang)}</span>
        <span class="day-sum">${g.expense ? t('spent', { v: fmtMoney(g.expense) }) : ''}${g.expense && g.income ? ' · ' : ''}${g.income ? t('received', { v: fmtMoney(g.income) }) : ''}</span>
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
    <svg class="donut" viewBox="0 0 168 168" role="img" aria-label="${t('shareByCategory')}">
      <circle cx="84" cy="84" r="${R}" stroke="var(--sep)"></circle>
      ${has ? rings : ''}
    </svg>`;
}

function renderStats() {
  const lang = getLang();
  const { income, expense, balance } = monthStats(state.statsMonth);
  const bd = categoryBreakdown(state.statsMonth, 'expense');
  const canNext = state.statsMonth < todayMonth();
  const rows = bd.items.slice(0, 9).map((item, i) => `
    <div class="legend-row">
      <span class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
      <span class="legend-name">${icon(item.icon, 15)} ${esc(categoryName(item, lang))}</span>
      <span class="legend-pct">${Math.round(item.pct * 100)}%</span>
      <span class="legend-amt">${fmtMoney(item.amount)}</span>
    </div>`).join('');

  const tr = trend(6, state.statsMonth, lang);
  const max = Math.max(...tr.map((x) => x.expense), 1);
  const bars = tr.map((x) => {
    const h = Math.max(Math.round((x.expense / max) * 92), x.expense ? 6 : 3);
    return `
    <div class="trend-col ${x.month === state.statsMonth ? 'is-current' : ''}">
      <div class="trend-bar" style="height:${h}px"></div>
      <div class="trend-label">${x.label}</div>
    </div>`;
  }).join('');

  $('#view-stats').innerHTML = `
    <div class="monthbar">
      <button class="month-nav-btn" type="button" data-nav="prev" aria-label="${t('prevMonth')}">‹</button>
      <div class="month-label">${monthLabel(state.statsMonth, lang)}</div>
      <button class="month-nav-btn" type="button" data-nav="next" aria-label="${t('nextMonth')}" ${canNext ? '' : 'disabled'}>›</button>
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">${t('spendingByCategory')}</span>
        <span class="stats-total">${t('total', { v: fmtMoney(expense) })}</span>
      </div>
      ${bd.items.length === 0 ? `
        <div class="empty" style="padding:32px 0 28px">
          <div class="empty-title">${t('noSpending')}</div>
        </div>` : `
        <div class="donut-wrap">${donutSVG(bd)}</div>
        <div class="legend">${rows}</div>`}
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">${t('overview')}</span>
        <span class="stats-total">${t('netLine', { v: fmtMoney(balance) })}</span>
      </div>
      <div class="legend">
        <div class="legend-row">
          <span class="legend-dot" style="background:var(--income)"></span>
          <span class="legend-name">${t('income')}</span>
          <span class="legend-amt" style="color:var(--income)">+${fmtMoney(income)}</span>
        </div>
        <div class="legend-row">
          <span class="legend-dot" style="background:var(--expense)"></span>
          <span class="legend-name">${t('expense')}</span>
          <span class="legend-amt" style="color:var(--expense)">-${fmtMoney(expense)}</span>
        </div>
      </div>
    </div>

    <div class="card stats-card">
      <div class="stats-head">
        <span class="stats-title">${t('last6')}</span>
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
  const lang = getLang();
  const langButtons = LANGS.map((l) => `
    <button type="button" class="lang-opt ${l.id === lang ? 'is-on' : ''}" data-lang="${l.id}">${l.label}</button>`).join('');

  $('#view-me').innerHTML = `
    <div class="group-title">${t('data')}</div>
    <div class="setting-group">
      <button class="setting-row" type="button" data-action="export">
        <span class="setting-icon">${icon('download', 20)}</span>
        <span class="setting-label">${t('exportBackup')}</span>
        <span class="setting-value">JSON</span>
      </button>
      <button class="setting-row" type="button" data-action="import">
        <span class="setting-icon">${icon('upload', 20)}</span>
        <span class="setting-label">${t('importBackup')}</span>
        <span class="setting-value">${t('merge')}</span>
      </button>
      <button class="setting-row danger" type="button" data-action="clear">
        <span class="setting-icon">${icon('trash', 20)}</span>
        <span class="setting-label">${t('clearAll')}</span>
        <span class="setting-value">${t('entriesCount', { n: total })}</span>
      </button>
    </div>

    <div class="group-title">${t('about')}</div>
    <div class="setting-group">
      <div class="setting-row">
        <span class="setting-icon">${icon('globe', 20)}</span>
        <span class="setting-label">${t('language')}</span>
        <span class="lang-seg">${langButtons}</span>
      </div>
      <div class="setting-row">
        <span class="setting-icon">${icon('home', 20)}</span>
        <span class="setting-label">${t('addToHome')}</span>
        <span class="setting-value">${t('safariShare')}</span>
      </div>
      <div class="setting-row">
        <span class="setting-icon">${icon('lock', 20)}</span>
        <span class="setting-label">${t('storage')}</span>
        <span class="setting-value">${t('thisDevice')}</span>
      </div>
      <div class="setting-row">
        <span class="setting-icon">${icon('info', 20)}</span>
        <span class="setting-label">${t('version')}</span>
        <span class="setting-value">${APP_VERSION}</span>
      </div>
    </div>

    <div class="card about-box">${t('aboutText')}</div>`;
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
  const lang = getLang();
  $('#sheetTitle').textContent = state.editingId ? t('editEntry') : t('newEntry');
  $('#btnDelete').hidden = !state.editingId;
  $('#amountValue').textContent = formatDisplayAmount(d.amount);
  $('#fDate').value = d.date;

  const slot = $('#noteSlot');
  if (state.noteOpen) {
    slot.innerHTML = `<input id="fNote" class="note-input" type="text" maxlength="60" value="${esc(d.note)}" placeholder="${esc(t('notePlaceholder'))}" autocomplete="off">`;
    const input = $('#fNote');
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  } else {
    slot.innerHTML = `<button class="note-chip" id="noteChip" type="button">${d.note ? esc(d.note) : `＋ ${esc(t('note'))}`}</button>`;
  }

  for (const btn of document.querySelectorAll('#typeSeg button')) {
    btn.classList.toggle('is-active', btn.dataset.type === d.type);
  }

  $('#catGrid').innerHTML = CATEGORIES[d.type].map((c) => `
    <button class="cat ${c.id === d.category ? 'is-active' : ''}" type="button" data-cat="${c.id}">
      <span class="cat-icon">${icon(c.icon, 22)}</span><span>${categoryName(c, lang)}</span>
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
  state.noteOpen = false;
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
    toast(t('enterAmount'));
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
    toast(err && err.message ? err.message : t('saveFailed'));
    return;
  }
  const wasEditing = !!state.editingId;
  state.month = d.date.slice(0, 7);
  if (state.view === 'stats') state.statsMonth = state.month;
  closeSheet();
  renderList();
  if (state.view === 'stats') renderStats();
  toast(wasEditing ? t('updated') : t('saved'));
}

/* ---------------- 数据操作 ---------------- */
async function doExport() {
  const text = exportJSON();
  const stamp = todayISO().replace(/-/g, '');
  const name = t('backupFileName', { date: stamp });
  try {
    // iOS 上「分享文件」比 a[download] 可靠，优先用系统分享面板
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      toast(t('backupCreated'));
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
    toast(t('backupCreated'));
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    toast(t('exportFailed'));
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
      toast(added > 0 ? t('importedCount', { n: added }) : t('nothingNew'));
    } catch (err) {
      toast(err && err.message ? err.message : t('importFailed'));
    }
  };
  reader.onerror = () => toast(t('readFailed'));
  reader.readAsText(file);
}

/* ---------------- 语言 ---------------- */
function applyStaticI18n() {
  document.documentElement.lang = getLang() === 'zh' ? 'zh-CN' : 'en';
  document.title = t('appTitle');
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  }
}

function switchLang(id) {
  if (id === getLang()) return;
  setLang(id);
  applyStaticI18n();
  renderChrome();
  renderList();
  renderStats();
  renderMe();
  if (!$('#sheet').hidden) renderSheet();
}

/* ---------------- 事件 ---------------- */
function initEvents() {
  document.addEventListener('click', (e) => {
    const langBtn = e.target.closest('.lang-opt');
    if (langBtn) {
      switchLang(langBtn.dataset.lang);
      return;
    }

    const noteChip = e.target.closest('#noteChip');
    if (noteChip) {
      state.noteOpen = true;
      renderSheet();
      return;
    }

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
      const ok = globalThis.confirm?.(t('deleteEntryConfirm'));
      if (!ok || !state.editingId) return;
      deleteEntry(state.editingId);
      closeSheet();
      renderList();
      renderStats();
      toast(t('deleted'));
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
      const ok = globalThis.confirm?.(t('clearConfirm', { n: allEntries().length }));
      if (!ok) return;
      clearAll();
      renderMe();
      renderList();
      renderStats();
      toast(t('cleared'));
    }
  });

  $('#fDate').addEventListener('change', (e) => {
    if (e.target.value) state.draft.date = e.target.value;
  });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'fNote') state.draft.note = e.target.value;
  });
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
  setLang(getLang());
  applyStaticI18n();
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
