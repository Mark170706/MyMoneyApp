import type { Account, Currency, TxType } from '../db/types';

export interface ParsedInput {
  type: TxType;
  /** null, если сумма не найдена */
  amount: number | null;
  /** Валюта, если указана явно */
  currency?: Currency;
  /** Счёт, если указан словом («нал», «карта») */
  accountId?: string;
  /** Для перевода «снял 2000»: счёт назначения */
  toAccountId?: string;
  /** Описание без суммы, валюты и счёта */
  note: string;
}

const CURRENCY_WORDS: Record<string, Currency> = {
  'грн': 'UAH', 'грн.': 'UAH', 'гривен': 'UAH', 'гривна': 'UAH', 'гривны': 'UAH', 'гривня': 'UAH',
  'гривень': 'UAH', 'uah': 'UAH', '₴': 'UAH',
  'kč': 'CZK', 'kc': 'CZK', 'czk': 'CZK', 'крон': 'CZK', 'кроны': 'CZK', 'крона': 'CZK', 'кр': 'CZK',
  '$': 'USD', 'usd': 'USD', 'долл': 'USD', 'доллар': 'USD', 'доллара': 'USD', 'долларов': 'USD', 'бакс': 'USD', 'баксов': 'USD',
  '€': 'EUR', 'eur': 'EUR', 'евро': 'EUR',
};

/** Слова, превращающие ввод в снятие наличных (перевод карта → наличные) */
const WITHDRAW_WORDS = new Set(['снял', 'сняла', 'снять', 'снятие', 'банкомат', 'atm', 'bankomat']);
const INCOME_WORDS = new Set(['доход', 'получил', 'получила', 'пришло', 'пришли']);

const NUM_RE = /^([+-])?(\d+(?:[.,]\d+)?)([^\d.,]*)$/i;
const THOUSAND = ['k', 'к', 'тыс'];

/** Разбор хвоста числа: «грн», «k», «кгрн» → множитель и валюта; null — это не число */
function parseSuffix(suf: string): { mul: number; cur?: Currency } | null {
  if (!suf) return { mul: 1 };
  if (CURRENCY_WORDS[suf]) return { mul: 1, cur: CURRENCY_WORDS[suf] };
  for (const t of THOUSAND) {
    if (suf === t) return { mul: 1000 };
    if (suf.startsWith(t) && CURRENCY_WORDS[suf.slice(t.length)]) return { mul: 1000, cur: CURRENCY_WORDS[suf.slice(t.length)] };
  }
  return null;
}
const CUR_PREFIX_RE = /^([$€₴])(\d+(?:[.,]\d+)?)$/;

export const normalize = (s: string) =>
  s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

/**
 * Разбор строки быстрого ввода.
 * «кебаб 180», «аренда 12000 карта», «+5000 зарплата», «+2000 грн мама», «снял 2000»
 */
export function parseQuickInput(raw: string, accounts: Pick<Account, 'id' | 'aliases' | 'name' | 'currency'>[] = []): ParsedInput {
  let text = raw.trim();
  let type: TxType = 'expense';

  if (text.startsWith('+')) {
    type = 'income';
    text = text.slice(1).trim();
  } else if (text.startsWith('-') || text.startsWith('−')) {
    text = text.slice(1).trim();
  }

  // «12 000» → «12000»: склеиваем группы разрядов
  text = text.replace(/(^|\s)(\d{1,3})\s(\d{3})(?=\s|$|[^\d\s])/g, '$1$2$3');

  const tokens = text.split(/\s+/).filter(Boolean);
  const aliasMap = new Map<string, string>();
  for (const a of accounts) {
    aliasMap.set(normalize(a.name), a.id);
    for (const al of a.aliases) aliasMap.set(normalize(al), a.id);
  }

  let amount: number | null = null;
  let currency: Currency | undefined;
  let accountId: string | undefined;
  let withdraw = false;
  const noteParts: string[] = [];

  const setCurrency = (c: Currency) => {
    if (!currency) currency = c;
  };

  for (const tok of tokens) {
    const low = normalize(tok);

    if (amount === null) {
      const pre = CUR_PREFIX_RE.exec(low);
      if (pre) {
        amount = parseFloat(pre[2].replace(',', '.'));
        setCurrency(CURRENCY_WORDS[pre[1]]);
        continue;
      }
      const m = NUM_RE.exec(low);
      const suf = m ? parseSuffix(m[3]) : null;
      if (m && suf) {
        if (m[1] === '+') type = 'income';
        amount = parseFloat(m[2].replace(',', '.')) * suf.mul;
        if (suf.cur) setCurrency(suf.cur);
        continue;
      }
    }
    if (low === '+') {
      type = 'income';
      continue;
    }
    if (CURRENCY_WORDS[low] !== undefined) {
      setCurrency(CURRENCY_WORDS[low]);
      continue;
    }
    if (!accountId && aliasMap.has(low)) {
      accountId = aliasMap.get(low);
      continue;
    }
    if (WITHDRAW_WORDS.has(low) && type === 'expense') {
      withdraw = true;
      continue;
    }
    if (INCOME_WORDS.has(low) && noteParts.length === 0) {
      type = 'income';
      continue;
    }
    noteParts.push(tok);
  }

  const result: ParsedInput = {
    type,
    amount: amount !== null && isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null,
    currency,
    accountId,
    note: noteParts.join(' '),
  };

  if (withdraw) {
    // «снял 2000» — с карты (или указанного счёта) в наличные той же валюты
    const cur = currency ?? accounts.find((a) => a.id === accountId)?.currency ?? 'CZK';
    const isCash = (a: Pick<Account, 'aliases'>) => a.aliases.some((x) => ['нал', 'наличные', 'cash'].includes(x));
    const cash = accounts.find((a) => isCash(a) && a.currency === cur);
    const from = accountId && accountId !== cash?.id
      ? accountId
      : accounts.find((a) => !isCash(a) && a.currency === cur)?.id;
    if (cash && from) {
      result.type = 'transfer';
      result.accountId = from;
      result.toAccountId = cash.id;
    }
  }
  return result;
}

/** Выбор итогового счёта и суммы в его валюте */
export function resolveAccount(
  parsed: ParsedInput,
  accounts: Pick<Account, 'id' | 'currency' | 'archived'>[],
  defaultAccountId: string,
): { accountId: string; currency: Currency } {
  const active = accounts.filter((a) => !a.archived);
  const byId = (id?: string) => active.find((a) => a.id === id);
  const explicit = byId(parsed.accountId);
  // Явно указанный счёт главнее; если валюта другая, сумма будет пересчитана по курсу
  if (explicit) return { accountId: explicit.id, currency: parsed.currency ?? explicit.currency };
  if (parsed.currency) {
    const def = byId(defaultAccountId);
    if (def?.currency === parsed.currency) return { accountId: def.id, currency: parsed.currency };
    const match = active.find((a) => a.currency === parsed.currency);
    if (match) return { accountId: match.id, currency: parsed.currency };
  }
  const def = byId(defaultAccountId) ?? active[0];
  return { accountId: def.id, currency: parsed.currency ?? def.currency };
}
