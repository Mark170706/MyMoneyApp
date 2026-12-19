import type { Account, Category, Rates, Transaction } from '../db/types';
import { accMap, txCZK } from './balances';
import { spentByCategory } from './budgets';
import { DAY, endOfDay, endOfWeek, startOfDay, startOfWeek } from './dates';
import { fmt } from './money';
import { CAT } from '../db/seed';

export interface Insight {
  key: string;
  emoji: string;
  title: string;
  text: string;
  categoryId?: string;
}

interface Ctx {
  txs: Transaction[];
  accounts: Pick<Account, 'id' | 'currency'>[];
  categories: Category[];
  rates: Rates;
  now?: number;
}

/** Минимальные траты за неделю, чтобы рост считался заметным */
const MIN_WEEK = 300;

/** Привычки: рост категории 2 недели подряд, фастфуд чаще 3 раз в неделю */
export function detectHabits({ txs, accounts, categories, rates, now = Date.now() }: Ctx): Insight[] {
  const out: Insight[] = [];
  const end = endOfDay(now);
  const w = (i: number) => spentByCategory(txs, accounts, rates, end - (i + 1) * 7 * DAY + 1, end - i * 7 * DAY);
  const [w0, w1, w2] = [w(0), w(1), w(2)];

  for (const c of categories) {
    if (c.kind !== 'expense' || c.archived || c.id === CAT.rent || c.id === CAT.debts) continue;
    const a = w2.get(c.id) ?? 0;
    const b = w1.get(c.id) ?? 0;
    const d = w0.get(c.id) ?? 0;
    if (a > 0 && b > a && d > b && d >= MIN_WEEK) {
      out.push({
        key: `grow-${c.id}`,
        emoji: '📈',
        title: `${c.emoji} ${c.name} растёт`,
        text: `Две недели подряд траты растут: ${fmt(a)} → ${fmt(b)} → ${fmt(d)}. Стоит присмотреться.`,
        categoryId: c.id,
      });
    }
  }

  const weekAgo = startOfDay(now - 6 * DAY);
  const ff = txs.filter((t) => t.type === 'expense' && t.categoryId === CAT.fastfood && t.date >= weekAgo && t.date <= end);
  if (ff.length > 3) {
    const accs = accMap(accounts);
    const sum = ff.reduce((s, t) => s + txCZK(t, accs, rates), 0);
    out.push({
      key: 'fastfood-often',
      emoji: '🍔',
      title: `Фастфуд ${ff.length} раз за неделю`,
      text: `Это ${fmt(sum)} за 7 дней. Пара ужинов дома сэкономит примерно ${fmt((sum / ff.length) * 2)}.`,
      categoryId: CAT.fastfood,
    });
  }
  return out;
}

export interface WeekSummary {
  from: number;
  to: number;
  income: number;
  expense: number;
  best?: { category: Category; delta: number };
  worst?: { category: Category; delta: number };
  debtPaid: number;
}

/** Итоги текущей недели (пн–вс) в сравнении с прошлой */
export function weekSummary({ txs, accounts, categories, rates, now = Date.now() }: Ctx): WeekSummary {
  const from = startOfWeek(now);
  const to = endOfWeek(now);
  const accs = accMap(accounts);
  let income = 0;
  let expense = 0;
  let debtPaid = 0;
  for (const t of txs) {
    if (t.date < from || t.date > to) continue;
    const v = txCZK(t, accs, rates);
    if (t.type === 'income') income += v;
    if (t.type === 'expense') {
      expense += v;
      if (t.debtId) debtPaid += v;
    }
  }
  const cur = spentByCategory(txs, accounts, rates, from, to);
  const prev = spentByCategory(txs, accounts, rates, from - 7 * DAY, from - 1);
  let best: WeekSummary['best'];
  let worst: WeekSummary['worst'];
  for (const c of categories) {
    if (c.kind !== 'expense' || c.id === CAT.debts) continue;
    const delta = (cur.get(c.id) ?? 0) - (prev.get(c.id) ?? 0);
    if (delta === 0) continue;
    if (delta < 0 && (!best || delta < best.delta)) best = { category: c, delta };
    if (delta > 0 && (!worst || delta > worst.delta)) worst = { category: c, delta };
  }
  return { from, to, income, expense, best, worst, debtPaid };
}

/** Нужно ли напомнить о бэкапе (раз в неделю) */
export const needsBackup = (lastBackupAt: number | undefined, hasData: boolean, now = Date.now()) =>
  hasData && (!lastBackupAt || now - lastBackupAt > 7 * DAY);

