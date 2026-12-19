import { describe, expect, it } from 'vitest';
import { buildCSV, parseBackup } from './exportData';
import { seedAccounts, seedCategories, CAT } from '../db/seed';
import { d, tx } from './testUtils';

describe('CSV', () => {
  it('экранирует кавычки и запятые', () => {
    const accs = new Map(seedAccounts().map((a) => [a.id, a]));
    const cats = new Map(seedCategories().map((c) => [c.id, c]));
    const csv = buildCSV([tx({ amount: 180, date: d(2026, 3, 1), note: 'кебаб, "большой"', categoryId: CAT.fastfood })], accs, cats);
    const line = csv.split('\n')[1];
    expect(line).toContain('-180.00');
    expect(line).toContain('"кебаб, ""большой"""');
    expect(line).toContain('Фастфуд/доставка');
  });
});

describe('parseBackup', () => {
  it('отклоняет чужие файлы', () => {
    expect(() => parseBackup('nope')).toThrow();
    expect(() => parseBackup('{"a":1}')).toThrow();
  });
  it('принимает свой формат', () => {
    const b = parseBackup(JSON.stringify({ app: 'koshelek-marka', version: 1, accounts: [], categories: [], transactions: [] }));
    expect(b.version).toBe(1);
  });
});
