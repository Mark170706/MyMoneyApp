import { describe, expect, it } from 'vitest';
import { buildDraft } from './quick';
import { seedAccounts, seedCategories, ACC_CARD, ACC_CASH, ACC_UAH, CAT } from '../db/seed';
import { RATES } from './testUtils';

const ctx = { accounts: seedAccounts(), categories: seedCategories(), rules: [], rates: RATES, defaultAccountId: ACC_CARD };

describe('buildDraft', () => {
  it('кебаб 180 → фастфуд, карта', () => {
    expect(buildDraft('кебаб 180', ctx)).toMatchObject({ type: 'expense', amount: 180, accountId: ACC_CARD, categoryId: CAT.fastfood });
  });
  it('аренда 12000 карта', () => {
    expect(buildDraft('аренда 12000 карта', ctx)).toMatchObject({ amount: 12000, categoryId: CAT.rent, accountId: ACC_CARD });
  });
  it('+5000 зарплата → доход «Работа»', () => {
    expect(buildDraft('+5000 зарплата', ctx)).toMatchObject({ type: 'income', categoryId: CAT.work });
  });
  it('+2000 грн мама → гривневый счёт, помощь близких', () => {
    expect(buildDraft('+2000 грн мама', ctx)).toMatchObject({ type: 'income', amount: 2000, accountId: ACC_UAH, categoryId: CAT.family });
  });
  it('гривны на кроновый счёт пересчитываются', () => {
    const d = buildDraft('+2000 грн мама нал', ctx)!;
    expect(d.accountId).toBe(ACC_CASH);
    expect(d.amount).toBe(1000);
    expect(d.original).toEqual({ amount: 2000, currency: 'UAH' });
  });
  it('снял 2000 → перевод', () => {
    expect(buildDraft('снял 2000', ctx)).toMatchObject({ type: 'transfer', accountId: ACC_CARD, toAccountId: ACC_CASH, toAmount: 2000 });
  });
  it('ручная категория', () => {
    expect(buildDraft('кебаб 180', ctx, { categoryId: CAT.fun })).toMatchObject({ categoryId: CAT.fun, categorySource: 'manual' });
  });
  it('без суммы — null', () => {
    expect(buildDraft('кебаб', ctx)).toBeNull();
  });
});
