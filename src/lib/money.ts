import type { Currency, Rates } from '../db/types';

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  CZK: 'Kč',
  UAH: '₴',
  USD: '$',
  EUR: '€',
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Курс: сколько CZK за единицу валюты */
export const rateOf = (cur: Currency, rates: Rates): number =>
  cur === 'CZK' ? 1 : rates[cur] || 1;

export const toCZK = (amount: number, cur: Currency, rates: Rates) => amount * rateOf(cur, rates);

export const convert = (amount: number, from: Currency, to: Currency, rates: Rates) =>
  from === to ? amount : (amount * rateOf(from, rates)) / rateOf(to, rates);

const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

/** 12 345 Kč; дробные показываем только если они есть */
export function fmt(amount: number, cur: Currency = 'CZK', opts: { sign?: boolean; exact?: boolean } = {}) {
  const abs = Math.abs(amount);
  const useDecimals = opts.exact || (abs < 100 && abs % 1 !== 0);
  const body = (useDecimals ? nf2 : nf0).format(useDecimals ? abs : Math.round(abs));
  const sign = amount < 0 ? '−' : opts.sign && amount > 0 ? '+' : '';
  const sym = CURRENCY_SYMBOL[cur];
  return cur === 'USD' ? `${sign}$${body}` : `${sign}${body} ${sym}`;
}

/** Только число без валюты */
export const fmtNum = (n: number) => nf0.format(Math.round(n)).replace(/\u00a0/g, ' ');
