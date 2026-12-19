import { db, uid } from './db';
import { defaultSettings, seedAccounts, seedCategories, seedDebts, seedRecurring, CAT } from './seed';
import type { Debt, Recurring, Settings, Transaction } from './types';
import { learn } from '../lib/categorize';
import { monthKey } from '../lib/dates';
import { round2 } from '../lib/money';

export async function ensureSeed() {
  await db.transaction('rw', [db.settings, db.accounts, db.categories, db.debts, db.recurring], async () => {
    if (await db.settings.get('main')) return;
    await db.settings.put(defaultSettings());
    await db.accounts.bulkPut(seedAccounts());
    await db.categories.bulkPut(seedCategories());
    await db.debts.bulkPut(seedDebts());
    await db.recurring.bulkPut(seedRecurring());
  });
}

export const updateSettings = (patch: Partial<Settings>) => db.settings.update('main', patch);

export type NewTx = Omit<Transaction, 'id' | 'createdAt'>;

export async function addTx(t: NewTx): Promise<Transaction> {
  const tx: Transaction = { ...t, amount: round2(t.amount), id: uid(), createdAt: Date.now() };
  await db.transactions.add(tx);
  return tx;
}

/** Обновить операцию; если пользователь сменил категорию — запомнить */
export async function updateTx(id: string, patch: Partial<Transaction>) {
  await db.transaction('rw', [db.transactions, db.rules, db.debts], async () => {
    const prev = await db.transactions.get(id);
    if (!prev) return;
    const next = { ...prev, ...patch };
    await db.transactions.put(next);
    if (patch.categoryId && patch.categoryId !== prev.categoryId && next.note.trim()) {
      await rememberCategory(next.note, patch.categoryId);
    }
    if (prev.debtId || next.debtId) await syncDebtClosed(next.debtId ?? prev.debtId!);
  });
}

export async function rememberCategory(note: string, categoryId: string) {
  const existing = await db.rules.toArray();
  await db.rules.bulkPut(learn(note, categoryId, existing));
}

export async function deleteTx(id: string): Promise<Transaction | undefined> {
  const tx = await db.transactions.get(id);
  if (!tx) return;
  await db.transactions.delete(id);
  if (tx.recurringId) {
    // Отмена оплаты регулярного платежа
    const r = await db.recurring.get(tx.recurringId);
    if (r && r.lastPaid === monthKey(tx.date)) await db.recurring.update(r.id, { lastPaid: undefined });
  }
  if (tx.debtId) await syncDebtClosed(tx.debtId);
  return tx;
}

export async function restoreTx(tx: Transaction) {
  await db.transactions.put(tx);
  if (tx.recurringId) await db.recurring.update(tx.recurringId, { lastPaid: monthKey(tx.date) });
  if (tx.debtId) await syncDebtClosed(tx.debtId);
}

/** Пометить долг закрытым/открытым по сумме выплат. Возвращает true, если долг только что закрыт */
export async function syncDebtClosed(debtId: string): Promise<boolean> {
  const debt = await db.debts.get(debtId);
  if (!debt) return false;
  const pays = await db.transactions.where('debtId').equals(debtId).toArray();
  const paid = pays.reduce((s, t) => s + (t.debtAmount ?? 0), 0);
  const closed = paid >= debt.total - 0.005;
  if (closed && !debt.closedAt) {
    await db.debts.update(debtId, { closedAt: Date.now() });
    return true;
  }
  if (!closed && debt.closedAt) await db.debts.update(debtId, { closedAt: undefined });
  return false;
}

/** Выплата долга = расход категории «Долги» */
export async function payDebt(debt: Debt, p: { amount: number; accountId: string; debtAmount: number; date?: number; note?: string }) {
  const tx = await addTx({
    type: 'expense',
    amount: p.amount,
    accountId: p.accountId,
    categoryId: CAT.debts,
    note: p.note || `Долг: ${debt.name}`,
    date: p.date ?? Date.now(),
    debtId: debt.id,
    debtAmount: round2(p.debtAmount),
  });
  const closed = await syncDebtClosed(debt.id);
  return { tx, closed };
}

export async function payRecurring(r: Recurring, amount = r.amount, date = Date.now()) {
  const tx = await addTx({
    type: 'expense',
    amount,
    accountId: r.accountId,
    categoryId: r.categoryId,
    note: r.name,
    date,
    recurringId: r.id,
  });
  await db.recurring.update(r.id, { lastPaid: monthKey(date) });
  return tx;
}

export async function resetAll() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
  await ensureSeed();
}

export { CAT };
