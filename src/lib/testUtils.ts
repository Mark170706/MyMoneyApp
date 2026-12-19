import type { Transaction } from '../db/types';
import type { Rates } from '../db/types';

export const RATES: Rates = { UAH: 0.5, USD: 20, EUR: 25, updatedAt: 0, source: 'manual' };

let n = 0;
export const tx = (p: Partial<Transaction> & Pick<Transaction, 'amount' | 'date'>): Transaction => ({
  id: `t${++n}`,
  type: 'expense',
  accountId: 'acc-card',
  note: '',
  createdAt: p.date,
  ...p,
});

/** Локальная дата: d(2026, 3, 12, 14) */
export const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h).getTime();
