export type Currency = 'CZK' | 'UAH' | 'USD' | 'EUR';
export const CURRENCIES: Currency[] = ['CZK', 'UAH', 'USD', 'EUR'];

export interface Account {
  id: string;
  name: string;
  emoji: string;
  currency: Currency;
  /** Остаток на момент начала учёта, в валюте счёта */
  initialBalance: number;
  /** Слова, по которым быстрый ввод выбирает этот счёт */
  aliases: string[];
  /** Учитывать ли в «можно тратить сегодня» */
  inSpendable: boolean;
  order: number;
  archived?: boolean;
}

export type CategoryKind = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  kind: CategoryKind;
  keywords: string[];
  /** Месячный лимит в CZK, если задан */
  budget?: number;
  order: number;
  archived?: boolean;
}

export type TxType = 'expense' | 'income' | 'transfer';

export interface Transaction {
  id: string;
  type: TxType;
  /** Сумма в валюте счёта accountId, всегда положительная */
  amount: number;
  accountId: string;
  categoryId?: string;
  note: string;
  /** Время операции, ms */
  date: number;
  createdAt: number;
  /** Для переводов: счёт назначения и сумма зачисления в его валюте */
  toAccountId?: string;
  toAmount?: number;
  /** Выплата долга: id долга и сумма в валюте долга */
  debtId?: string;
  debtAmount?: number;
  /** Оплата регулярного платежа */
  recurringId?: string;
}

export interface Debt {
  id: string;
  name: string;
  /** Кому/за что */
  note: string;
  total: number;
  currency: Currency;
  createdAt: number;
  closedAt?: number;
}

export interface Recurring {
  id: string;
  name: string;
  emoji: string;
  amount: number;
  accountId: string;
  categoryId: string;
  /** День месяца 1..31 */
  day: number;
  /** Последний оплаченный месяц, формат YYYY-MM */
  lastPaid?: string;
  active: boolean;
}

/** Выученное правило: слово/фраза → категория */
export interface LearnedRule {
  key: string;
  categoryId: string;
  hits: number;
  updatedAt: number;
}

export interface Rates {
  /** Сколько CZK стоит 1 единица валюты */
  UAH: number;
  USD: number;
  EUR: number;
  updatedAt: number;
  source: 'api' | 'manual' | 'default';
}

export type ThemeMode = 'system' | 'dark' | 'light';

export interface Settings {
  id: 'main';
  onboarded: boolean;
  theme: ThemeMode;
  sound: boolean;
  haptics: boolean;
  rates: Rates;
  /** Не обновлять курс из сети */
  manualRates: boolean;
  pinHash?: string;
  lastBackupAt?: number;
  notifications: boolean;
  defaultAccountId: string;
  /** Скрытые карточки инсайтов: ключ → до какого времени скрыть */
  dismissed: Record<string, number>;
  /** Месяц, в котором уже было показано конфетти за бюджет */
  celebratedMonth?: string;
}
