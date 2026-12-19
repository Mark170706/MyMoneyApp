import { db } from '../db/db';
import { updateSettings } from '../db/repo';
import type { Account, Category, Debt, LearnedRule, Recurring, Settings, Transaction } from '../db/types';
import { toInputDate, fmtTime } from './dates';

export interface Backup {
  app: 'koshelek-marka';
  version: 1;
  exportedAt: number;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  debts: Debt[];
  recurring: Recurring[];
  rules: LearnedRule[];
  settings: Settings[];
}

export async function buildBackup(): Promise<Backup> {
  const [accounts, categories, transactions, debts, recurring, rules, settings] = await Promise.all([
    db.accounts.toArray(),
    db.categories.toArray(),
    db.transactions.toArray(),
    db.debts.toArray(),
    db.recurring.toArray(),
    db.rules.toArray(),
    db.settings.toArray(),
  ]);
  return { app: 'koshelek-marka', version: 1, exportedAt: Date.now(), accounts, categories, transactions, debts, recurring, rules, settings };
}

/**
 * Сохранить файл: на iPhone через меню «Поделиться» (Сохранить в Файлы, AirDrop, Telegram),
 * иначе обычной загрузкой.
 */
export async function saveFile(name: string, content: string, mime: string): Promise<boolean> {
  const file = new File([content], name, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export async function downloadBackup() {
  const data = await buildBackup();
  const ok = await saveFile(`koshelek-backup-${toInputDate(Date.now())}.json`, JSON.stringify(data, null, 1), 'application/json');
  if (ok) await updateSettings({ lastBackupAt: Date.now() });
  return ok;
}

export function parseBackup(text: string): Backup {
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('Файл не похож на JSON');
  }
  if (j?.app !== 'koshelek-marka' || !Array.isArray(j.transactions) || !Array.isArray(j.accounts) || !Array.isArray(j.categories)) {
    throw new Error('Это не бэкап «Кошелька Марка»');
  }
  return j as Backup;
}

/** Полная замена данных содержимым бэкапа */
export async function restoreBackup(b: Backup) {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
    await db.accounts.bulkPut(b.accounts);
    await db.categories.bulkPut(b.categories);
    await db.transactions.bulkPut(b.transactions);
    await db.debts.bulkPut(b.debts ?? []);
    await db.recurring.bulkPut(b.recurring ?? []);
    await db.rules.bulkPut(b.rules ?? []);
    if (b.settings?.length) await db.settings.bulkPut(b.settings.map((s) => ({ ...s, onboarded: true })));
  });
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const TYPE_RU = { expense: 'Расход', income: 'Доход', transfer: 'Перевод' } as const;

export function buildCSV(txs: Transaction[], accounts: Map<string, Account>, categories: Map<string, Category>): string {
  const head = ['Дата', 'Время', 'Тип', 'Сумма', 'Валюта', 'Счёт', 'Категория', 'Описание', 'На счёт', 'Сумма зачисления'];
  const rows = [...txs]
    .sort((a, b) => a.date - b.date)
    .map((t) => {
      const acc = accounts.get(t.accountId);
      const to = t.toAccountId ? accounts.get(t.toAccountId) : undefined;
      return [
        toInputDate(t.date),
        fmtTime(t.date),
        TYPE_RU[t.type],
        (t.type === 'expense' ? -t.amount : t.amount).toFixed(2),
        acc?.currency ?? '',
        acc?.name ?? '',
        t.categoryId ? categories.get(t.categoryId)?.name ?? '' : '',
        t.note,
        to?.name ?? '',
        t.toAmount !== undefined ? t.toAmount.toFixed(2) : '',
      ].map(csvCell).join(',');
    });
  // BOM, чтобы Excel/Numbers правильно открыли кириллицу
  return '\ufeff' + [head.join(','), ...rows].join('\n');
}
