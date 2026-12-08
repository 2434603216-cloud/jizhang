/**
 * 语言包与切换
 * 默认英文；选择会存进 localStorage（键 ledger.lang），与账目数据分开。
 */
const STORAGE_KEY = 'ledger.lang';

const STRINGS = {
  en: {
    appTitle: 'Ledger',
    tabEntries: 'Entries',
    tabStats: 'Stats',
    tabMe: 'Me',
    income: 'Income',
    expense: 'Expense',
    net: 'Net',
    noEntries: 'No entries this month',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    spent: 'Spent {v}',
    received: 'Received {v}',
    shareByCategory: 'Share by category',
    spendingByCategory: 'Spending by category',
    total: 'Total {v}',
    noSpending: 'No spending yet',
    overview: 'Income & expense',
    netLine: 'Net {v}',
    last6: 'Spending, last 6 months',
    data: 'Data',
    exportBackup: 'Export backup',
    importBackup: 'Import backup',
    merge: 'Merge',
    clearAll: 'Clear all entries',
    entriesCount: '{n} entries',
    about: 'About',
    addToHome: 'Add to Home Screen',
    safariShare: 'Safari share menu',
    storage: 'Storage',
    thisDevice: 'This device',
    version: 'Version',
    aboutText: 'Everything is kept in this browser only — nothing is uploaded anywhere. Export a JSON backup before switching phones or clearing browser data.',
    language: 'Language',
    newEntry: 'New entry',
    editEntry: 'Edit entry',
    date: 'Date',
    note: 'Note',
    notePlaceholder: 'Optional',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    enterAmount: 'Enter an amount first',
    saveFailed: 'Could not save',
    updated: 'Updated',
    saved: 'Saved',
    backupCreated: 'Backup created',
    exportFailed: 'Export failed — try a desktop browser',
    importedCount: 'Imported {n} entries',
    nothingNew: 'Nothing new to import',
    importFailed: 'Import failed',
    readFailed: 'Could not read the file',
    deleteEntryConfirm: 'Delete this entry?',
    deleted: 'Deleted',
    clearConfirm: "Delete all {n} entries? This can't be undone.",
    cleared: 'Cleared',
    backupFileName: 'ledger-backup-{date}.json'
  },
  zh: {
    appTitle: '记账',
    tabEntries: '明细',
    tabStats: '统计',
    tabMe: '我的',
    income: '收入',
    expense: '支出',
    net: '结余',
    noEntries: '本月还没有记录',
    prevMonth: '上个月',
    nextMonth: '下个月',
    spent: '支出 {v}',
    received: '收入 {v}',
    shareByCategory: '分类占比',
    spendingByCategory: '支出构成',
    total: '合计 {v}',
    noSpending: '本月还没有支出',
    overview: '收支概览',
    netLine: '结余 {v}',
    last6: '近 6 个月支出',
    data: '数据',
    exportBackup: '导出备份',
    importBackup: '导入备份',
    merge: '合并',
    clearAll: '清空全部记录',
    entriesCount: '{n} 笔',
    about: '关于',
    addToHome: '添加到主屏幕',
    safariShare: 'Safari 分享菜单',
    storage: '存储方式',
    thisDevice: '仅本机',
    version: '版本',
    aboutText: '所有账目只保存在这台设备的浏览器里，不上传任何服务器。换手机或清理浏览器数据前，请先「导出备份」。',
    language: '语言',
    newEntry: '记一笔',
    editEntry: '编辑',
    date: '日期',
    note: '备注',
    notePlaceholder: '可选',
    save: '保存',
    cancel: '取消',
    delete: '删除',
    enterAmount: '请先输入金额',
    saveFailed: '保存失败',
    updated: '已更新',
    saved: '已记下',
    backupCreated: '备份已生成',
    exportFailed: '导出失败，可以试试用桌面浏览器打开',
    importedCount: '已导入 {n} 笔',
    nothingNew: '没有新的记录',
    importFailed: '导入失败',
    readFailed: '读取文件失败',
    deleteEntryConfirm: '删除这笔记录？',
    deleted: '已删除',
    clearConfirm: '将删除全部 {n} 笔记录，且无法恢复。确定吗？',
    cleared: '已清空',
    backupFileName: '记账备份-{date}.json'
  }
};

export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'zh', label: '中文' }
];

function readLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {}
  return 'en';
}

let current = readLang();

export function getLang() {
  return current;
}

export function setLang(id) {
  if (!STRINGS[id]) return;
  current = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch {}
  document.documentElement.lang = id === 'zh' ? 'zh-CN' : 'en';
}

export function t(key, vars) {
  const table = STRINGS[current] || STRINGS.en;
  const raw = table[key] ?? STRINGS.en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
