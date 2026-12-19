import type { Account, Category, Rates, Transaction } from '../db/types';
import { accMap, txCZK } from './balances';
import { daysInMonth, endOfMonth, plural, startOfMonth } from './dates';
import { fmt } from './money';

export type BudgetLevel = 'ok' | 'warn' | 'over';

/** Траты по категориям за период в CZK */
export function spentByCategory(
  txs: Transaction[],
  accounts: Pick<Account, 'id' | 'currency'>[],
  rates: Rates,
  from: number,
  to: number,
  type: 'expense' | 'income' = 'expense',
): Map<string, number> {
  const accs = accMap(accounts);
  const m = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== type || t.date < from || t.date > to || !t.categoryId) continue;
    m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + txCZK(t, accs, rates));
  }
  return m;
}

export const budgetLevel = (pct: number): BudgetLevel => (pct > 1 ? 'over' : pct >= 0.7 ? 'warn' : 'ok');

export const LEVEL_COLOR: Record<BudgetLevel, string> = {
  ok: 'var(--c-ok)',
  warn: 'var(--c-warn)',
  over: 'var(--c-over)',
};

/** Доля прошедшего месяца (сегодняшний день считается прошедшим) */
export const monthProgress = (now = Date.now()) => new Date(now).getDate() / daysInMonth(now);

export interface BudgetRow {
  category: Category;
  spent: number;
  budget: number;
  pct: number;
  level: BudgetLevel;
  /** Тратим быстрее, чем идёт месяц */
  aheadOfPace: boolean;
}

export function budgetRows(
  categories: Category[],
  txs: Transaction[],
  accounts: Pick<Account, 'id' | 'currency'>[],
  rates: Rates,
  now = Date.now(),
): BudgetRow[] {
  const spent = spentByCategory(txs, accounts, rates, startOfMonth(now), endOfMonth(now));
  const prog = monthProgress(now);
  return categories
    .filter((c) => c.kind === 'expense' && !c.archived && c.budget && c.budget > 0)
    .map((c) => {
      const s = spent.get(c.id) ?? 0;
      const pct = s / c.budget!;
      return { category: c, spent: s, budget: c.budget!, pct, level: budgetLevel(pct), aheadOfPace: pct > prog + 0.1 };
    })
    .sort((a, b) => b.pct - a.pct);
}

export interface BudgetWarning {
  level: 'warn' | 'over';
  text: string;
}

/**
 * Предупреждение при вводе траты: превышение лимита или слишком быстрый темп.
 * spentBefore — траты категории в этом месяце до новой операции.
 */
export function budgetWarning(
  category: Pick<Category, 'name' | 'budget'>,
  spentBefore: number,
  amount: number,
  now = Date.now(),
): BudgetWarning | null {
  const budget = category.budget;
  if (!budget || budget <= 0) return null;
  const after = spentBefore + amount;
  const name = category.name.toLowerCase();
  if (after > budget) {
    return {
      level: 'over',
      text: `Лимит на ${name} превышен: ${fmt(after)} из ${fmt(budget)} (+${fmt(after - budget)})`,
    };
  }
  const pct = after / budget;
  const prog = monthProgress(now);
  if (pct >= 0.5 && pct > prog + 0.15) {
    const d = new Date(now).getDate();
    return {
      level: 'warn',
      text: `Ты потратил на ${name} ${fmt(after)} из ${fmt(budget)}, а прошло только ${d} ${plural(d, 'день', 'дня', 'дней')}`,
    };
  }
  return null;
}
