import type { Rates } from '../db/types';

/**
 * Бесплатные источники без ключа. Оба отдают курсы относительно CZK:
 * сколько единиц валюты за 1 CZK, поэтому для «CZK за единицу» берём 1/x.
 */
const SOURCES: { url: string; pick: (j: any) => Record<string, number> | undefined }[] = [
  {
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/czk.min.json',
    pick: (j) => j?.czk && { UAH: j.czk.uah, USD: j.czk.usd, EUR: j.czk.eur },
  },
  {
    url: 'https://latest.currency-api.pages.dev/v1/currencies/czk.min.json',
    pick: (j) => j?.czk && { UAH: j.czk.uah, USD: j.czk.usd, EUR: j.czk.eur },
  },
  {
    url: 'https://open.er-api.com/v6/latest/CZK',
    pick: (j) => j?.rates && { UAH: j.rates.UAH, USD: j.rates.USD, EUR: j.rates.EUR },
  },
];

const valid = (x: unknown): x is number => typeof x === 'number' && isFinite(x) && x > 0;

export async function fetchRates(signal?: AbortSignal): Promise<Rates | null> {
  for (const s of SOURCES) {
    try {
      const res = await fetch(s.url, { signal, cache: 'no-store' });
      if (!res.ok) continue;
      const r = s.pick(await res.json());
      if (r && valid(r.UAH) && valid(r.USD) && valid(r.EUR)) {
        return {
          UAH: +(1 / r.UAH).toFixed(5),
          USD: +(1 / r.USD).toFixed(4),
          EUR: +(1 / r.EUR).toFixed(4),
          updatedAt: Date.now(),
          source: 'api',
        };
      }
    } catch {
      // нет сети или источник недоступен — пробуем следующий
    }
  }
  return null;
}

/** Обновлять не чаще раза в 6 часов */
export const ratesStale = (r: Rates, now = Date.now()) => now - r.updatedAt > 6 * 3600_000;
