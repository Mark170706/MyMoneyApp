import type { Account, Rates, Recurring, Transaction } from '../db/types';
import { accMap, isDailySpend, totalBalanceCZK, txCZK } from './balances';
import { daysInMonth, monthKey, startOfDay, endOfDay } from './dates';
import { toCZK } from './money';

export interface SpendableInput {
  accounts: Account[];
  txs: Transaction[];
  recurring: Recurring[];
  rates: Rates;
  now?: number;
}

export interface SpendableResult {
  /** Сколько ещё можно потратить сегодня (может быть < 0) */
  left: number;
  /** Дневной лимит на сегодня */
  dailyLimit: number;
  /** Повседневные траты за сегодня, CZK */
  spentToday: number;
  /** Текущий баланс учитываемых счетов, CZK */
  balance: number;
  /** Неоплаченные регулярные платежи этого месяца, CZK */
  upcoming: number;
  /** Дней до конца месяца, включая сегодня */
  daysLeft: number;
}

/** Неоплаченные в этом месяце регулярные платежи */
export const unpaidRecurring = (recurring: Recurring[], now = Date.now()) =>
  recurring.filter((r) => r.active && r.lastPaid !== monthKey(now));

/**
 * «Можно тратить сегодня» =
 *   (баланс на начало дня − неоплаченные обязательные платежи) / оставшиеся дни − уже потраченное сегодня.
 * Баланс на начало дня = текущий баланс + повседневные траты сегодня,
 * поэтому каждая трата уменьшает остаток на сегодня рубль в рубль, а не «размазывается» по месяцу.
 */
export function spendableToday({ accounts, txs, recurring, rates, now = Date.now() }: SpendableInput): SpendableResult {
  const accs = accMap(accounts);
  const counted = new Set(accounts.filter((a) => a.inSpendable && !a.archived).map((a) => a.id));
  const balance = totalBalanceCZK(accounts, txs, rates);

  const from = startOfDay(now);
  const to = endOfDay(now);
  const spentToday = txs
    .filter((t) => t.date >= from && t.date <= to && isDailySpend(t) && counted.has(t.accountId))
    .reduce((s, t) => s + txCZK(t, accs, rates), 0);

  const upcoming = unpaidRecurring(recurring, now).reduce(
    (s, r) => s + toCZK(r.amount, accs.get(r.accountId)?.currency ?? 'CZK', rates),
    0,
  );

  const daysLeft = daysInMonth(now) - new Date(now).getDate() + 1;
  const available = balance + spentToday - upcoming;
  const dailyLimit = Math.max(0, available / daysLeft);
  return {
    left: dailyLimit - spentToday,
    dailyLimit,
    spentToday,
    balance,
    upcoming,
    daysLeft,
  };
}
