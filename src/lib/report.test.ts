import { describe, expect, it } from 'vitest';
import { buildReport } from './report';
import { seedAccounts, seedCategories, seedDebts, CAT } from '../db/seed';
import { RATES, d, tx } from './testUtils';
import { accountBalances } from './balances';

describe('buildReport', () => {
  const accounts = seedAccounts();
  const categories = seedCategories().map((c) => (c.id === CAT.fastfood ? { ...c, budget: 2000 } : c));
  const txs = [
    tx({ amount: 2500, date: d(2026, 6, 10), categoryId: CAT.fastfood, note: 'кебаб | xl' }),
    tx({ amount: 400, date: d(2026, 5, 10), categoryId: CAT.fastfood }),
    tx({ type: 'income', amount: 30000, date: d(2026, 6, 5), categoryId: CAT.work, note: 'зарплата' }),
    tx({ amount: 2000, date: d(2026, 6, 12), categoryId: CAT.debts, debtId: 'debt-fines', debtAmount: 2000 }),
  ];
  const md = buildReport(
    { txs, accounts, categories, debts: seedDebts(d(2026, 1, 1)), rates: RATES, balances: accountBalances(accounts, txs) },
    { from: d(2026, 6, 1, 0), to: d(2026, 6, 30, 23) },
    { from: d(2026, 5, 1, 0), to: d(2026, 5, 31, 23) },
    d(2026, 6, 30),
  );

  it('итоги и динамика', () => {
    expect(md).toContain('## Итоги');
    expect(md).toMatch(/Доходы \| 30 000 Kč/);
    expect(md).toContain('+525%'); // фастфуд 400 → 2500
  });
  it('превышение бюджета', () => {
    expect(md).toMatch(/Фастфуд\/доставка \| 2 500 Kč \| 2 000 Kč \| 125% \| превышен на 500 Kč/);
  });
  it('долги и топ трат', () => {
    expect(md).toContain('Штрафы: осталось 3 000 Kč');
    expect(md).toContain('## Топ-10 трат');
    expect(md).toContain('кебаб \\| xl');
  });
  it('финальный вопрос', () => {
    expect(md.trim().endsWith('Проанализируй мои траты и дай 3 конкретных совета.')).toBe(true);
  });
});

describe('periodKind', () => {
  it('распознаёт месяц и неделю', async () => {
    const { periodKind, startOfMonth, endOfMonth, startOfWeek, endOfWeek } = await import('./dates');
    const t = d(2026, 6, 15);
    expect(periodKind({ from: startOfMonth(t), to: endOfMonth(t) })).toBe('month');
    expect(periodKind({ from: startOfWeek(t), to: endOfWeek(t) })).toBe('week');
    expect(periodKind({ from: d(2026, 6, 3), to: d(2026, 6, 20) })).toBe('custom');
  });
});
