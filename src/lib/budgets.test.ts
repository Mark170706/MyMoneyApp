import { describe, expect, it } from 'vitest';
import { budgetLevel, budgetWarning } from './budgets';
import { d } from './testUtils';

describe('budgetLevel', () => {
  it('цвета по порогам', () => {
    expect(budgetLevel(0.5)).toBe('ok');
    expect(budgetLevel(0.7)).toBe('warn');
    expect(budgetLevel(1)).toBe('warn');
    expect(budgetLevel(1.01)).toBe('over');
  });
});

describe('budgetWarning', () => {
  const ff = { name: 'Фастфуд', budget: 2000 };
  it('темп: 1600 из 2000 на 12-й день', () => {
    const w = budgetWarning(ff, 1420, 180, d(2026, 3, 12));
    expect(w?.level).toBe('warn');
    expect(w?.text).toContain('прошло только 12 дней');
    expect(w?.text).toMatch(/1\s600/);
  });
  it('превышение', () => {
    expect(budgetWarning(ff, 1900, 180, d(2026, 3, 28))?.level).toBe('over');
  });
  it('в пределах темпа — молчим', () => {
    expect(budgetWarning(ff, 1000, 100, d(2026, 3, 20))).toBeNull();
  });
  it('без лимита — молчим', () => {
    expect(budgetWarning({ name: 'x' }, 99999, 1, d(2026, 3, 2))).toBeNull();
  });
});
