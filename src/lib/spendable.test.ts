import { describe, expect, it } from 'vitest';
import { spendableToday } from './spendable';
import { seedAccounts, ACC_CARD, ACC_CASH, ACC_UAH, CAT } from '../db/seed';
import type { Account, Recurring } from '../db/types';
import { RATES, d, tx } from './testUtils';

const withBalances = (card: number, cash = 0, uah = 0): Account[] =>
  seedAccounts().map((a) => ({ ...a, initialBalance: a.id === ACC_CARD ? card : a.id === ACC_CASH ? cash : uah }));

const rent: Recurring = { id: 'r1', name: 'Аренда', emoji: '🏠', amount: 12000, accountId: ACC_CARD, categoryId: CAT.rent, day: 1, active: true };

describe('spendableToday', () => {
  // 1 июня 2026, в месяце 30 дней → осталось 30 дней
  const now = d(2026, 6, 1, 10);

  it('баланс делится на оставшиеся дни', () => {
    const r = spendableToday({ accounts: withBalances(30000), txs: [], recurring: [], rates: RATES, now });
    expect(r.daysLeft).toBe(30);
    expect(r.dailyLimit).toBe(1000);
    expect(r.left).toBe(1000);
  });

  it('вычитает неоплаченные регулярные платежи', () => {
    const r = spendableToday({ accounts: withBalances(42000), txs: [], recurring: [rent], rates: RATES, now });
    expect(r.upcoming).toBe(12000);
    expect(r.dailyLimit).toBe(1000);
  });

  it('оплаченный в этом месяце платёж не вычитается', () => {
    const paid = { ...rent, lastPaid: '2026-06' };
    const r = spendableToday({ accounts: withBalances(30000), txs: [], recurring: [paid], rates: RATES, now });
    expect(r.upcoming).toBe(0);
    expect(r.dailyLimit).toBe(1000);
  });

  it('трата сегодня уменьшает остаток на сегодня полностью', () => {
    const txs = [tx({ amount: 300, date: d(2026, 6, 1, 9), categoryId: CAT.fastfood })];
    const r = spendableToday({ accounts: withBalances(30000), txs, recurring: [], rates: RATES, now });
    expect(r.spentToday).toBe(300);
    expect(r.dailyLimit).toBe(1000);
    expect(r.left).toBe(700);
  });

  it('вчерашние траты уменьшают лимит на оставшиеся дни', () => {
    const now2 = d(2026, 6, 21, 10); // осталось 10 дней
    const txs = [tx({ amount: 1000, date: d(2026, 6, 20) })];
    const r = spendableToday({ accounts: withBalances(11000), txs, recurring: [], rates: RATES, now: now2 });
    expect(r.daysLeft).toBe(10);
    expect(r.dailyLimit).toBe(1000);
  });

  it('перерасход сегодня даёт отрицательный остаток', () => {
    const txs = [tx({ amount: 1500, date: d(2026, 6, 1, 9) })];
    const r = spendableToday({ accounts: withBalances(30000), txs, recurring: [], rates: RATES, now });
    expect(r.left).toBe(-500);
  });

  it('гривневый счёт пересчитывается в кроны', () => {
    const r = spendableToday({ accounts: withBalances(0, 0, 60000), txs: [], recurring: [], rates: RATES, now });
    expect(r.balance).toBe(30000);
    expect(r.dailyLimit).toBe(1000);
  });

  it('переводы между счетами не тратят деньги', () => {
    const txs = [tx({ type: 'transfer', amount: 2000, accountId: ACC_CARD, toAccountId: ACC_CASH, toAmount: 2000, date: d(2026, 6, 1, 9) })];
    const r = spendableToday({ accounts: withBalances(30000), txs, recurring: [], rates: RATES, now });
    expect(r.spentToday).toBe(0);
    expect(r.left).toBe(1000);
  });

  it('оплата регулярного платежа сегодня не съедает дневной лимит', () => {
    const txs = [tx({ amount: 12000, date: d(2026, 6, 1, 9), recurringId: 'r1' })];
    const r = spendableToday({ accounts: withBalances(42000), txs, recurring: [{ ...rent, lastPaid: '2026-06' }], rates: RATES, now });
    expect(r.spentToday).toBe(0);
    expect(r.dailyLimit).toBe(1000);
  });

  it('счёт вне бюджета не учитывается', () => {
    const accs = withBalances(30000, 0, 60000).map((a) => (a.id === ACC_UAH ? { ...a, inSpendable: false } : a));
    const r = spendableToday({ accounts: accs, txs: [], recurring: [], rates: RATES, now });
    expect(r.balance).toBe(30000);
  });

  it('не уходит в минус, если денег меньше обязательных платежей', () => {
    const r = spendableToday({ accounts: withBalances(5000), txs: [], recurring: [rent], rates: RATES, now });
    expect(r.dailyLimit).toBe(0);
    expect(r.left).toBe(0);
  });

  it('последний день месяца', () => {
    const r = spendableToday({ accounts: withBalances(800), txs: [], recurring: [], rates: RATES, now: d(2026, 6, 30) });
    expect(r.daysLeft).toBe(1);
    expect(r.left).toBe(800);
  });
});
