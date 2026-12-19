import { describe, expect, it } from 'vitest';
import { categorize, learn } from './categorize';
import { seedCategories, CAT } from '../db/seed';
import type { LearnedRule } from '../db/types';

const cats = seedCategories();
const c = (note: string, rules: LearnedRule[] = [], kind: 'expense' | 'income' = 'expense') =>
  categorize(note, kind, cats, rules, kind === 'expense' ? CAT.other : CAT.incOther).categoryId;

describe('categorize', () => {
  it('ключевые слова', () => {
    expect(c('кебаб')).toBe(CAT.fastfood);
    expect(c('Макдак')).toBe(CAT.fastfood);
    expect(c('lidl')).toBe(CAT.groceries);
    expect(c('Albert вечером')).toBe(CAT.groceries);
    expect(c('аренда')).toBe(CAT.rent);
    expect(c('штраф за парковку')).toBe(CAT.fines);
  });

  it('bolt food — фастфуд, а bolt — транспорт', () => {
    expect(c('bolt food')).toBe(CAT.fastfood);
    expect(c('bolt')).toBe(CAT.transport);
  });

  it('формы слова', () => {
    expect(c('кебабы с другом')).toBe(CAT.fastfood);
  });

  it('неизвестное — Прочее', () => {
    expect(c('что-то странное')).toBe(CAT.other);
    expect(c('')).toBe(CAT.other);
  });

  it('доходы', () => {
    expect(c('зарплата', [], 'income')).toBe(CAT.work);
    expect(c('мама', [], 'income')).toBe(CAT.family);
    expect(c('что-то', [], 'income')).toBe(CAT.incOther);
  });

  it('запоминает исправление', () => {
    const rules = learn('кофе', CAT.groceries, []);
    expect(c('кофе', rules)).toBe(CAT.groceries);
    // слово в другой фразе тоже
    expect(c('кофе утром', rules)).toBe(CAT.groceries);
  });

  it('новая правка перезаписывает старую', () => {
    let rules = learn('ozon', CAT.fun, []);
    rules = learn('ozon', CAT.health, rules);
    expect(c('ozon', rules)).toBe(CAT.health);
  });
});
