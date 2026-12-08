/**
 * 记账 · 数据层
 * 纯本地存储（localStorage），金额一律用「分」的整数保存，避免浮点误差。
 * 该模块不依赖 DOM，可在浏览器与 Node 中直接运行、测试。
 */

export const STORAGE_KEY = 'jizhang.v1';
export const APP_VERSION = '1.5.1';

export const CATEGORIES = {
  expense: [
    { id: 'eat', name: 'Eating', nameZh: '吃饭', icon: 'eat' },
    { id: 'shop', name: 'Shopping', nameZh: '购物', icon: 'shop' },
    { id: 'make', name: 'Production', nameZh: '生产', icon: 'make' },
    { id: 'transit', name: 'Transit', nameZh: '交通', icon: 'transit' },
    { id: 'out', name: 'Going out', nameZh: '出行', icon: 'out' }
  ],
  income: [
    { id: 'salary', name: 'Salary', nameZh: '工资', icon: 'wallet' },
    { id: 'bonus', name: 'Bonus', nameZh: '奖金', icon: 'gift' },
    { id: 'invest', name: 'Investments', nameZh: '理财', icon: 'chart' },
    { id: 'parttime', name: 'Side gig', nameZh: '兼职', icon: 'briefcase' },
    { id: 'other', name: 'Other', nameZh: '其他', icon: 'spark' }
  ]
};

/** 旧版本的分类 id：只用于把老记录显示清楚，不再出现在选择器里 */
const LEGACY = {
  food: { name: 'Food', nameZh: '餐饮', icon: 'eat' },
  traffic: { name: 'Transport', nameZh: '交通', icon: 'transit' },
  shopping: { name: 'Shopping', nameZh: '购物', icon: 'shop' },
  housing: { name: 'Housing', nameZh: '居住', icon: 'home' },
  fun: { name: 'Fun', nameZh: '娱乐', icon: 'spark' },
  health: { name: 'Health', nameZh: '医疗', icon: 'receipt' },
  study: { name: 'Study', nameZh: '学习', icon: 'receipt' },
  gift: { name: 'Gifts', nameZh: '人情', icon: 'gift' },
  other: { name: 'Other', nameZh: '其他', icon: 'spark' },
  'other-in': { name: 'Other', nameZh: '其他', icon: 'spark' }
};

const CATEGORY_LOOKUP = new Map();
for (const type of ['expense', 'income']) {
  for (const c of CATEGORIES[type]) CATEGORY_LOOKUP.set(`${type}:${c.id}`, c);
}

export function categoryOf(type, id) {
  const found = CATEGORY_LOOKUP.get(`${type}:${id}`);
  if (found) return found;
  const legacy = LEGACY[id];
  if (legacy) return { id, ...legacy };
  return { id, name: id, nameZh: id, icon: 'receipt' };
}

/** 按当前语言取分类名 */
export function categoryName(cat, lang = 'en') {
  return lang === 'zh' ? (cat.nameZh || cat.name) : cat.name;
}

/** 环形图 / 排行配色：取 CSS 变量，随浅色/深色主题自动切换 */
export const PALETTE = Array.from({ length: 9 }, (_, i) => `var(--chart-${i + 1})`);

const state = { entries: [], loaded: false };

function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/* ---------------- 基础工具 ---------------- */

const pad2 = (n) => String(n).padStart(2, '0');

export function todayISO(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function monthOf(isoDate) {
  return String(isoDate || '').slice(0, 7);
}

export function todayMonth() {
  return todayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function monthLabel(monthKey, lang = 'en') {
  const [y, m] = monthKey.split('-').map(Number);
  return lang === 'zh' ? `${y}年${m}月` : `${MONTHS[m - 1]} ${y}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateISO(isoDate, lang = 'en') {
  const [y, m, d] = isoDate.split('-').map(Number);
  return lang === 'zh' ? `${y}年${m}月${d}日` : `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function dayLabel(isoDate, lang = 'en') {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = todayISO();
  const yesterday = todayISO(new Date(Date.now() - 86400000));
  const zh = lang === 'zh';
  const week = zh ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] : WEEKDAYS;
  let label = zh ? `${m}月${d}日 ${week[date.getDay()]}` : `${week[date.getDay()]}, ${MONTHS[m - 1]} ${d}`;
  if (isoDate === today) label = `${zh ? '今天' : 'Today'} · ${label}`;
  else if (isoDate === yesterday) label = `${zh ? '昨天' : 'Yesterday'} · ${label}`;
  return label;
}

export function fmtMoney(cents) {
  const v = Math.round(Number(cents) || 0);
  const neg = v < 0;
  const abs = Math.abs(v);
  const yuan = Math.floor(abs / 100);
  const fen = pad2(abs % 100);
  return `${neg ? '-' : ''}${yuan.toLocaleString('en-US')}.${fen}`;
}

export function parseAmountToCents(text) {
  const s = String(text || '').trim();
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return 0;
  return Math.round(parseFloat(s) * 100);
}

function uid() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {}
  return `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function isValidEntry(e) {
  return !!e
    && typeof e.id === 'string' && e.id.length > 0
    && (e.type === 'expense' || e.type === 'income')
    && Number.isInteger(e.amountCents) && e.amountCents > 0
    && typeof e.category === 'string' && e.category.length > 0
    && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
    && (e.note == null || typeof e.note === 'string');
}

function normalizeEntry(raw) {
  return {
    id: raw.id,
    type: raw.type,
    amountCents: raw.amountCents,
    category: raw.category,
    note: typeof raw.note === 'string' ? raw.note.slice(0, 60) : '',
    date: raw.date,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now()
  };
}

/* ---------------- 读写 ---------------- */

export function load() {
  const s = storage();
  if (!s) {
    state.loaded = true;
    return state.entries;
  }
  try {
    const raw = s.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    const list = Array.isArray(data?.entries) ? data.entries : [];
    state.entries = list.filter(isValidEntry).map(normalizeEntry);
  } catch {
    state.entries = [];
  }
  state.loaded = true;
  return state.entries;
}

function persist() {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(STORAGE_KEY, JSON.stringify({ version: 1, app: 'jizhang', entries: state.entries }));
  } catch (err) {
    // 存储写满（iOS 隐私模式等）时不静默吞掉错误，交给上层提示
    throw new Error('Could not write to local storage — it may be full or in private mode');
  }
}

/** 全部记录：日期倒序，同一天按录入时间倒序 */
export function allEntries() {
  if (!state.loaded) load();
  return state.entries.slice().sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function byMonth(monthKey) {
  return allEntries().filter((e) => monthOf(e.date) === monthKey);
}

export function getEntry(id) {
  if (!state.loaded) load();
  return state.entries.find((e) => e.id === id) || null;
}

export function addEntry(input) {
  const entry = normalizeEntry({
    id: uid(),
    type: input.type,
    amountCents: input.amountCents,
    category: input.category,
    note: input.note || '',
    date: input.date,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  if (!isValidEntry(entry)) throw new Error('Invalid entry data');
  state.entries.push(entry);
  persist();
  return entry;
}

export function updateEntry(id, patch) {
  const e = getEntry(id);
  if (!e) throw new Error('Entry not found');
  const next = normalizeEntry({ ...e, ...patch, id: e.id, createdAt: e.createdAt, updatedAt: Date.now() });
  if (!isValidEntry(next)) throw new Error('Invalid entry data');
  Object.assign(e, next);
  persist();
  return e;
}

export function deleteEntry(id) {
  if (!state.loaded) load();
  const i = state.entries.findIndex((e) => e.id === id);
  if (i < 0) return false;
  state.entries.splice(i, 1);
  persist();
  return true;
}

export function clearAll() {
  state.entries = [];
  persist();
}

/** 仅用于测试：绕过 localStorage 注入初始数据 */
export function __setEntries(list) {
  state.entries = list.map(normalizeEntry);
  state.loaded = true;
}

/* ---------------- 统计 ---------------- */

export function monthStats(monthKey) {
  let income = 0;
  let expense = 0;
  for (const e of byMonth(monthKey)) {
    if (e.type === 'income') income += e.amountCents;
    else expense += e.amountCents;
  }
  return { income, expense, balance: income - expense };
}

export function categoryBreakdown(monthKey, type = 'expense') {
  const map = new Map();
  for (const e of byMonth(monthKey)) {
    if (e.type !== type) continue;
    map.set(e.category, (map.get(e.category) || 0) + e.amountCents);
  }
  const total = [...map.values()].reduce((a, b) => a + b, 0);
  return {
    total,
    items: [...map.entries()]
      .map(([category, amount]) => ({
        category,
        ...categoryOf(type, category),
        amount,
        pct: total > 0 ? amount / total : 0
      }))
      .sort((a, b) => b.amount - a.amount)
  };
}

/** 最近 count 个月（含 endMonth），按时间正序 */
export function trend(count = 6, endMonth = todayMonth(), lang = 'en') {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const key = shiftMonthKey(endMonth, -i);
    const st = monthStats(key);
    const mm = Number(key.slice(5));
    out.push({ month: key, label: lang === 'zh' ? `${mm}月` : MONTHS[mm - 1], income: st.income, expense: st.expense });
  }
  return out;
}

export function dayGroups(monthKey) {
  const groups = new Map();
  for (const e of byMonth(monthKey)) {
    if (!groups.has(e.date)) groups.set(e.date, []);
    groups.get(e.date).push(e);
  }
  return [...groups.entries()].map(([date, items]) => ({
    date,
    items,
    expense: items.filter((x) => x.type === 'expense').reduce((a, b) => a + b.amountCents, 0),
    income: items.filter((x) => x.type === 'income').reduce((a, b) => a + b.amountCents, 0)
  }));
}

/* ---------------- 备份 ---------------- */

export function exportJSON() {
  const payload = {
    app: 'jizhang',
    version: 1,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    entries: allEntries()
  };
  return JSON.stringify(payload, null, 2);
}

/** 按 id 合并；返回新增条数 */
export function importJSON(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Not a valid JSON file');
  }
  const list = Array.isArray(data) ? data : data?.entries;
  if (!Array.isArray(list)) throw new Error('No entries list found in this file');
  if (!state.loaded) load();
  const known = new Set(state.entries.map((e) => e.id));
  let added = 0;
  for (const raw of list) {
    if (!isValidEntry(raw) || known.has(raw.id)) continue;
    state.entries.push(normalizeEntry(raw));
    known.add(raw.id);
    added += 1;
  }
  if (added > 0) persist();
  return added;
}
