import type { Account, Rates, Transaction } from '../db/types';
import { toCZK } from './money';

export type AccMap = Map<string, Pick<Account, 'id' | 'currency'>>;

export const accMap = (accounts: Pick<Account, 'id' | 'currency'>[]): AccMap =>
  new Map(accounts.map((a) => [a.id, a]));

/** Сумма операции в CZK по валюте её счёта */
export function txCZK(tx: Transaction, accs: AccMap, rates: Rates): number {
  const cur = accs.get(tx.accountId)?.currency ?? 'CZK';
  return toCZK(tx.amount, cur, rates);
}

/** Баланс каждого счёта в его валюте */
export function accountBalances(accounts: Account[], txs: Transaction[]): Map<string, number> {
  const b = new Map<string, number>(accounts.map((a) => [a.id, a.initialBalance]));
  const add = (id: string | undefined, v: number) => {
    if (id && b.has(id)) b.set(id, (b.get(id) ?? 0) + v);
  };
  for (const t of txs) {
    if (t.type === 'income') add(t.accountId, t.amount);
    else if (t.type === 'expense') add(t.accountId, -t.amount);
    else {
      add(t.accountId, -t.amount);
      add(t.toAccountId, t.toAmount ?? t.amount);
    }
  }
  return b;
}

/** Суммарный баланс в CZK (по умолчанию только счета, учитываемые в бюджете) */
export function totalBalanceCZK(
  accounts: Account[],
  txs: Transaction[],
  rates: Rates,
  filter: (a: Account) => boolean = (a) => a.inSpendable && !a.archived,
): number {
  const b = accountBalances(accounts, txs);
  return accounts.filter(filter).reduce((s, a) => s + toCZK(b.get(a.id) ?? 0, a.currency, rates), 0);
}

/** Траты, которые считаются «повседневными»: не переводы, не регулярные платежи и не выплаты долгов */
export const isDailySpend = (t: Transaction) =>
  t.type === 'expense' && !t.recurringId && !t.debtId;
