import type { Debt, Rates, Transaction } from '../db/types';
import { DAY } from './dates';
import { toCZK } from './money';

export interface DebtState {
  debt: Debt;
  paid: number;
  left: number;
  pct: number;
  payments: Transaction[];
  /** Прогноз даты закрытия при текущем темпе */
  forecast: number | null;
}

/** Окно для оценки темпа выплат */
const PACE_WINDOW = 90 * DAY;

export function debtState(debt: Debt, txs: Transaction[], now = Date.now()): DebtState {
  const payments = txs.filter((t) => t.debtId === debt.id).sort((a, b) => b.date - a.date);
  const paid = payments.reduce((s, t) => s + (t.debtAmount ?? 0), 0);
  const left = Math.max(0, debt.total - paid);
  const pct = debt.total > 0 ? Math.min(1, paid / debt.total) : 1;
  return { debt, paid, left, pct, payments, forecast: forecastClose(debt, payments, left, now) };
}

/**
 * Темп = выплачено за последние 90 дней / длину окна.
 * Окно не короче 30 дней, чтобы один платёж вчера не дал «закроешь через неделю».
 */
export function forecastClose(debt: Debt, payments: Transaction[], left: number, now = Date.now()): number | null {
  if (left <= 0) return null;
  const since = now - PACE_WINDOW;
  const recent = payments.filter((p) => p.date >= since && p.date <= now);
  if (!recent.length) return null;
  const sum = recent.reduce((s, p) => s + (p.debtAmount ?? 0), 0);
  if (sum <= 0) return null;
  const firstPayment = Math.min(...recent.map((p) => p.date));
  const windowStart = Math.max(since, Math.min(debt.createdAt, firstPayment));
  const span = Math.max(30 * DAY, now - windowStart);
  const perDay = sum / span;
  return now + (left / perDay);
}

export const totalDebtCZK = (states: DebtState[], rates: Rates) =>
  states.reduce((s, d) => s + toCZK(d.left, d.debt.currency, rates), 0);

/** Общий прогноз — самая поздняя дата среди открытых долгов, null если по какому-то нет выплат */
export function overallForecast(states: DebtState[]): number | null {
  const open = states.filter((s) => s.left > 0);
  if (!open.length) return null;
  if (open.some((s) => s.forecast === null)) return null;
  return Math.max(...open.map((s) => s.forecast!));
}
