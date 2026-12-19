import Dexie, { type EntityTable } from 'dexie';
import type { Account, Category, Debt, LearnedRule, Recurring, Settings, Transaction } from './types';

export class WalletDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  recurring!: EntityTable<Recurring, 'id'>;
  rules!: EntityTable<LearnedRule, 'key'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('koshelek-marka');
    this.version(1).stores({
      accounts: 'id, order',
      categories: 'id, kind, order',
      transactions: 'id, date, type, accountId, categoryId, debtId, recurringId',
      debts: 'id, createdAt',
      recurring: 'id, day',
      rules: 'key',
      settings: 'id',
    });
  }
}

export const db = new WalletDB();

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
