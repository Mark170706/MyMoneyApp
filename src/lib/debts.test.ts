import { describe, expect, it } from 'vitest';
import { debtState } from './debts';
import { DAY } from './dates';
import type { Debt } from '../db/types';
import { d, tx } from './testUtils';

const debt: Debt = { id: 'd1', name: 'Тест', note: '', total: 1200, currency: 'USD', createdAt: d(2026, 1, 1) };

describe('debtState', () => {
  it('без выплат — нет прогноза', () => {
    const s = debtState(debt, [], d(2026, 3, 1));
    expect(s.left).toBe(1200);
    expect(s.forecast).toBeNull();
  });
  it('прогресс и прогноз', () => {
    const now = d(2026, 4, 1);
    const txs = [
      tx({ amount: 2000, date: d(2026, 2, 1), debtId: 'd1', debtAmount: 100 }),
      tx({ amount: 2000, date: d(2026, 3, 1), debtId: 'd1', debtAmount: 100 }),
      tx({ amount: 2000, date: d(2026, 3, 31), debtId: 'd1', debtAmount: 100 }),
    ];
    const s = debtState(debt, txs, now);
    expect(s.paid).toBe(300);
    expect(s.left).toBe(900);
    expect(s.pct).toBe(0.25);
    // ~300$ за ~90 дней → 900$ ещё примерно за 270 дней
    const days = (s.forecast! - now) / DAY;
    expect(days).toBeGreaterThan(240);
    expect(days).toBeLessThan(300);
  });
  it('закрытый долг', () => {
    const s = debtState(debt, [tx({ amount: 1, date: d(2026, 2, 1), debtId: 'd1', debtAmount: 1200 })], d(2026, 3, 1));
    expect(s.left).toBe(0);
    expect(s.pct).toBe(1);
    expect(s.forecast).toBeNull();
  });
});
