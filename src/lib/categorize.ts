import type { Category, CategoryKind, LearnedRule } from '../db/types';
import { normalize } from './parser';

export const tokenize = (note: string) =>
  normalize(note)
    .split(/[\s,.;:!?()"«»]+/)
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t));

/** Ключи, под которыми запоминаем исправление пользователя */
export function ruleKeys(note: string): string[] {
  const phrase = normalize(note);
  if (!phrase) return [];
  const toks = tokenize(note).filter((t) => t.length >= 3);
  const keys = [`p:${phrase}`];
  for (const t of toks) keys.push(`w:${t}`);
  return keys;
}

function keywordScore(note: string, tokens: string[], kw: string): number {
  const k = normalize(kw);
  if (!k) return 0;
  if (k.includes(' ')) return note.includes(k) ? k.length + 10 : 0;
  for (const t of tokens) {
    if (t === k) return k.length + 5;
    // «кебабы», «лидле» — начало слова, но только для достаточно длинных ключей
    if (k.length >= 4 && t.startsWith(k)) return k.length;
  }
  return 0;
}

export interface CategorizeResult {
  categoryId: string;
  source: 'learned' | 'keyword' | 'default';
}

/**
 * Автокатегория: сначала выученные правила (вся фраза, потом слова),
 * затем ключевые слова категорий, иначе «Прочее».
 */
export function categorize(
  note: string,
  kind: CategoryKind,
  categories: Category[],
  rules: LearnedRule[],
  fallbackId: string,
): CategorizeResult {
  const cats = categories.filter((c) => c.kind === kind && !c.archived);
  const valid = new Set(cats.map((c) => c.id));
  const norm = normalize(note);
  const tokens = tokenize(note);
  const ruleMap = new Map(rules.map((r) => [r.key, r]));

  if (norm) {
    const phrase = ruleMap.get(`p:${norm}`);
    if (phrase && valid.has(phrase.categoryId)) return { categoryId: phrase.categoryId, source: 'learned' };

    let best: LearnedRule | undefined;
    for (const t of tokens) {
      const r = ruleMap.get(`w:${t}`);
      if (r && valid.has(r.categoryId) && (!best || r.hits > best.hits)) best = r;
    }
    if (best) return { categoryId: best.categoryId, source: 'learned' };

    let bestScore = 0;
    let bestCat: string | undefined;
    for (const c of cats) {
      for (const kw of c.keywords) {
        const s = keywordScore(norm, tokens, kw);
        if (s > bestScore) {
          bestScore = s;
          bestCat = c.id;
        }
      }
    }
    if (bestCat) return { categoryId: bestCat, source: 'keyword' };
  }
  const fb = valid.has(fallbackId) ? fallbackId : cats[cats.length - 1]?.id ?? fallbackId;
  return { categoryId: fb, source: 'default' };
}

/** Новые/обновлённые правила после исправления категории пользователем */
export function learn(note: string, categoryId: string, existing: LearnedRule[], now = Date.now()): LearnedRule[] {
  const map = new Map(existing.map((r) => [r.key, r]));
  return ruleKeys(note).map((key) => {
    const prev = map.get(key);
    const hits = prev && prev.categoryId === categoryId ? prev.hits + 1 : 1;
    return { key, categoryId, hits, updatedAt: now };
  });
}
