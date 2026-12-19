import type { Account, Category, Rates, Transaction } from '../db/types';
import { accMap, accountBalances, txCZK } from './balances';
import { DAY, startOfDay, type Period } from './dates';
import { toCZK } from './money';

export interface CatTotal {
  category: Category;
  amount: number;
  count: number;
  share: number;
  /** Сумма в прошлом периоде */
  prev: number;
}

export interface PeriodStats {
  income: number;
  expense: number;
  net: number;
  byCategory: CatTotal[];
  incomeByCategory: CatTotal[];
  txCount: number;
}

interface Ctx {
  txs: Transaction[];
  accounts: Account[];
  categories: Category[];
  rates: Rates;
}

function totals(ctx: Ctx, p: Period) {
  const accs = accMap(ctx.accounts);
  let income = 0;
  let expense = 0;
  let txCount = 0;
  const exp = new Map<string, { a: number; n: number }>();
  const inc = new Map<string, { a: number; n: number }>();
  for (const t of ctx.txs) {
    if (t.date < p.from || t.date > p.to || t.type === 'transfer') continue;
    const v = txCZK(t, accs, ctx.rates);
    txCount++;
    const m = t.type === 'income' ? inc : exp;
    if (t.type === 'income') income += v;
    else expense += v;
    const k = t.categoryId ?? '';
    const e = m.get(k) ?? { a: 0, n: 0 };
    e.a += v;
    e.n++;
    m.set(k, e);
  }
  return { income, expense, exp, inc, txCount };
}

export function periodStats(ctx: Ctx, p: Period, prev: Period): PeriodStats {
  const cur = totals(ctx, p);
  const old = totals(ctx, prev);
  const catById = new Map(ctx.categories.map((c) => [c.id, c]));
  const list = (m: Map<string, { a: number; n: number }>, om: Map<string, { a: number; n: number }>, total: number): CatTotal[] =>
    [...m.entries()]
      .map(([id, e]) => ({
        category: catById.get(id) ?? { id, name: 'Без категории', emoji: '•', color: '#9aa5a1', kind: 'expense' as const, keywords: [], order: 99 },
        amount: e.a,
        count: e.n,
        share: total ? e.a / total : 0,
        prev: om.get(id)?.a ?? 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  return {
    income: cur.income,
    expense: cur.expense,
    net: cur.income - cur.expense,
    byCategory: list(cur.exp, old.exp, cur.expense),
    incomeByCategory: list(cur.inc, old.inc, cur.income),
    txCount: cur.txCount,
  };
}

/** Изменение в процентах; null, если сравнивать не с чем */
export const pctChange = (cur: number, prev: number): number | null => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

export interface DayPoint {
  day: number;
  expense: number;
  income: number;
}

export function byDay(ctx: Ctx, p: Period): DayPoint[] {
  const accs = accMap(ctx.accounts);
  const days: DayPoint[] = [];
  const idx = new Map<number, DayPoint>();
  for (let d = startOfDay(p.from); d <= p.to; d = startOfDay(d + DAY + 3600_000)) {
    const pt = { day: d, expense: 0, income: 0 };
    days.push(pt);
    idx.set(d, pt);
  }
  for (const t of ctx.txs) {
    if (t.date < p.from || t.date > p.to || t.type === 'transfer') continue;
    const pt = idx.get(startOfDay(t.date));
    if (!pt) continue;
    const v = txCZK(t, accs, ctx.rates);
    if (t.type === 'income') pt.income += v;
    else pt.expense += v;
  }
  return days;
}

/** Общий баланс (все счета, CZK) на конец каждого дня периода */
export function balanceLine(ctx: Ctx, p: Period, now = Date.now()): { day: number; balance: number }[] {
  const sorted = [...ctx.txs].sort((a, b) => a.date - b.date);
  const accs = ctx.accounts;
  const points: { day: number; balance: number }[] = [];
  let i = 0;
  const applied: Transaction[] = [];
  const end = Math.min(p.to, now);
  for (let d = startOfDay(p.from); d <= end; d = startOfDay(d + DAY + 3600_000)) {
    const dayEnd = d + DAY - 1;
    while (i < sorted.length && sorted[i].date <= dayEnd) applied.push(sorted[i++]);
    const b = accountBalances(accs, applied);
    points.push({ day: d, balance: accs.reduce((s, a) => s + toCZK(b.get(a.id) ?? 0, a.currency, ctx.rates), 0) });
  }
  return points;
}

/** Топ-N трат периода */
export function topExpenses(ctx: Ctx, p: Period, n = 10) {
  const accs = accMap(ctx.accounts);
  return ctx.txs
    .filter((t) => t.type === 'expense' && t.date >= p.from && t.date <= p.to)
    .map((t) => ({ tx: t, czk: txCZK(t, accs, ctx.rates) }))
    .sort((a, b) => b.czk - a.czk)
    .slice(0, n);
}
