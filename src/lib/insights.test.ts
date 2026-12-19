import { describe, expect, it } from 'vitest';
import { detectHabits, weekSummary } from './insights';
import { seedAccounts, seedCategories, CAT } from '../db/seed';
import { RATES, d, tx } from './testUtils';

const base = { accounts: seedAccounts(), categories: seedCategories(), rates: RATES };

describe('detectHabits', () => {
  const now = d(2026, 6, 21);
  it('фастфуд чаще 3 раз в неделю', () => {
    const txs = [15, 17, 19, 21].map((day) => tx({ amount: 200, date: d(2026, 6, day), categoryId: CAT.fastfood }));
    const ins = detectHabits({ ...base, txs, now });
    expect(ins.map((i) => i.key)).toContain('fastfood-often');
  });
  it('3 раза — ещё норм', () => {
    const txs = [15, 17, 19].map((day) => tx({ amount: 200, date: d(2026, 6, day), categoryId: CAT.fastfood }));
    expect(detectHabits({ ...base, txs, now }).find((i) => i.key === 'fastfood-often')).toBeUndefined();
  });
  it('рост категории 2 недели подряд', () => {
    const txs = [
      tx({ amount: 200, date: d(2026, 6, 2), categoryId: CAT.fun }),
      tx({ amount: 400, date: d(2026, 6, 10), categoryId: CAT.fun }),
      tx({ amount: 700, date: d(2026, 6, 18), categoryId: CAT.fun }),
    ];
    expect(detectHabits({ ...base, txs, now }).map((i) => i.key)).toContain(`grow-${CAT.fun}`);
  });
  it('без роста — тихо', () => {
    const txs = [
      tx({ amount: 700, date: d(2026, 6, 2), categoryId: CAT.fun }),
      tx({ amount: 400, date: d(2026, 6, 10), categoryId: CAT.fun }),
      tx({ amount: 700, date: d(2026, 6, 18), categoryId: CAT.fun }),
    ];
    expect(detectHabits({ ...base, txs, now })).toHaveLength(0);
  });
});

describe('weekSummary', () => {
  it('доходы, расходы, лучшая и худшая категории', () => {
    const now = d(2026, 6, 21); // воскресенье
    const txs = [
      tx({ amount: 1000, date: d(2026, 6, 10), categoryId: CAT.fastfood }),
      tx({ amount: 300, date: d(2026, 6, 16), categoryId: CAT.fastfood }),
      tx({ amount: 900, date: d(2026, 6, 17), categoryId: CAT.fun }),
      tx({ type: 'income', amount: 5000, date: d(2026, 6, 18), categoryId: CAT.work }),
      tx({ amount: 500, date: d(2026, 6, 19), categoryId: CAT.debts, debtId: 'x', debtAmount: 25 }),
    ];
    const s = weekSummary({ ...base, txs, now });
    expect(s.income).toBe(5000);
    expect(s.expense).toBe(1700);
    expect(s.debtPaid).toBe(500);
    expect(s.best?.category.id).toBe(CAT.fastfood);
    expect(s.worst?.category.id).toBe(CAT.fun);
  });
});
