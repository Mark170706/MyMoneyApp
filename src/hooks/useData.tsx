import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Account, Category, Debt, LearnedRule, Recurring, Settings, Transaction } from '../db/types';
import { accountBalances } from '../lib/balances';

export interface Data {
  settings: Settings;
  accounts: Account[];
  /** Все счета, включая архивные (для старых операций) */
  allAccounts: Account[];
  categories: Category[];
  allCategories: Category[];
  txs: Transaction[];
  debts: Debt[];
  recurring: Recurring[];
  rules: LearnedRule[];
  balances: Map<string, number>;
  accById: Map<string, Account>;
  catById: Map<string, Category>;
}

const Ctx = createContext<Data | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const settings = useLiveQuery(() => db.settings.get('main'));
  const allAccounts = useLiveQuery(() => db.accounts.orderBy('order').toArray());
  const allCategories = useLiveQuery(() => db.categories.orderBy('order').toArray());
  const txs = useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray());
  const debts = useLiveQuery(() => db.debts.orderBy('createdAt').toArray());
  const recurring = useLiveQuery(() => db.recurring.orderBy('day').toArray());
  const rules = useLiveQuery(() => db.rules.toArray());

  const value = useMemo<Data | null>(() => {
    if (!settings || !allAccounts || !allCategories || !txs || !debts || !recurring || !rules) return null;
    return {
      settings,
      allAccounts,
      accounts: allAccounts.filter((a) => !a.archived),
      allCategories,
      categories: allCategories.filter((c) => !c.archived),
      txs,
      debts,
      recurring,
      rules,
      balances: accountBalances(allAccounts, txs),
      accById: new Map(allAccounts.map((a) => [a.id, a])),
      catById: new Map(allCategories.map((c) => [c.id, c])),
    };
  }, [settings, allAccounts, allCategories, txs, debts, recurring, rules]);

  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Data {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData вне DataProvider');
  return v;
}
