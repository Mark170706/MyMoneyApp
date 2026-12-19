import type { Account, Category, Currency, LearnedRule, Rates, TxType } from '../db/types';
import { CAT } from '../db/seed';
import { parseQuickInput, resolveAccount } from './parser';
import { categorize } from './categorize';
import { CURRENCY_SYMBOL, convert, round2 } from './money';

export interface Draft {
  type: TxType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  toAmount?: number;
  categoryId?: string;
  note: string;
  /** Категория выбрана автоматически (а не пользователем) */
  categorySource: 'learned' | 'keyword' | 'default' | 'manual';
  /** Исходная сумма, если была пересчитана в валюту счёта */
  original?: { amount: number; currency: Currency };
}

interface Ctx {
  accounts: Account[];
  categories: Category[];
  rules: LearnedRule[];
  rates: Rates;
  defaultAccountId: string;
}

/** Строка быстрого ввода → готовая операция (или null, если нет суммы) */
export function buildDraft(text: string, ctx: Ctx, override?: { categoryId?: string; accountId?: string }): Draft | null {
  const parsed = parseQuickInput(text, ctx.accounts);
  if (parsed.amount === null) return null;
  const byId = new Map(ctx.accounts.map((a) => [a.id, a]));

  if (parsed.type === 'transfer' && parsed.accountId && parsed.toAccountId) {
    const from = byId.get(parsed.accountId)!;
    const to = byId.get(parsed.toAccountId)!;
    const amount = convert(parsed.amount, parsed.currency ?? from.currency, from.currency, ctx.rates);
    return {
      type: 'transfer',
      amount: round2(amount),
      accountId: from.id,
      toAccountId: to.id,
      toAmount: round2(convert(amount, from.currency, to.currency, ctx.rates)),
      note: parsed.note || 'Снятие наличных',
      categorySource: 'manual',
    };
  }

  const res = resolveAccount(override?.accountId ? { ...parsed, accountId: override.accountId } : parsed, ctx.accounts, ctx.defaultAccountId);
  const acc = byId.get(res.accountId)!;
  let amount = parsed.amount;
  let original: Draft['original'];
  let note = parsed.note;
  if (res.currency !== acc.currency) {
    original = { amount, currency: res.currency };
    amount = round2(convert(amount, res.currency, acc.currency, ctx.rates));
    note = `${note} (${parsed.amount} ${CURRENCY_SYMBOL[res.currency]})`.trim();
  }

  const kind = parsed.type === 'income' ? 'income' : 'expense';
  const auto = categorize(parsed.note, kind, ctx.categories, ctx.rules, kind === 'income' ? CAT.incOther : CAT.other);
  const manual = override?.categoryId && ctx.categories.find((c) => c.id === override.categoryId && c.kind === kind);

  return {
    type: parsed.type,
    amount,
    accountId: acc.id,
    categoryId: manual ? manual.id : auto.categoryId,
    categorySource: manual ? 'manual' : auto.source,
    note,
    original,
  };
}
