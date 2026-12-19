import type { Account, Category, Debt, Rates, Transaction } from '../db/types';
import { periodStats, pctChange, topExpenses } from './stats';
import { debtState, totalDebtCZK, overallForecast } from './debts';
import { fmtDateFull, fmtDate, daysInMonth, type Period, DAY, startOfDay } from './dates';
import { fmt } from './money';

interface Ctx {
  txs: Transaction[];
  accounts: Account[];
  categories: Category[];
  debts: Debt[];
  rates: Rates;
  balances: Map<string, number>;
}

const pct = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${Math.round(v)}%`);
const md = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** Markdown-отчёт за период для анализа в Claude */
export function buildReport(ctx: Ctx, period: Period, prev: Period, now = Date.now()): string {
  const s = periodStats(ctx, period, prev);
  const ps = periodStats(ctx, prev, { from: prev.from - (prev.to - prev.from) - 1, to: prev.from - 1 });
  const days = Math.max(1, Math.round((startOfDay(Math.min(period.to, now)) - startOfDay(period.from)) / DAY) + 1);
  const L: string[] = [];

  L.push(`# Мои финансы: ${fmtDateFull(period.from)} — ${fmtDateFull(period.to)}`);
  L.push('');
  L.push(`Основная валюта — чешские кроны (CZK). Суммы в других валютах пересчитаны по курсу: 1 UAH = ${ctx.rates.UAH} CZK, 1 USD = ${ctx.rates.USD} CZK. Живу в Чехии.`);
  L.push('');
  L.push('## Итоги');
  L.push('');
  L.push('| Показатель | Этот период | Прошлый период | Изменение |');
  L.push('|---|---:|---:|---:|');
  L.push(`| Доходы | ${fmt(s.income)} | ${fmt(ps.income)} | ${pct(pctChange(s.income, ps.income))} |`);
  L.push(`| Расходы | ${fmt(s.expense)} | ${fmt(ps.expense)} | ${pct(pctChange(s.expense, ps.expense))} |`);
  L.push(`| Итог (доходы − расходы) | ${fmt(s.net, 'CZK', { sign: true })} | ${fmt(ps.net, 'CZK', { sign: true })} | |`);
  L.push(`| Средний расход в день | ${fmt(s.expense / days)} | | |`);
  L.push('');
  L.push(`Прошлый период для сравнения: ${fmtDate(prev.from)} — ${fmtDate(prev.to)}. Операций за период: ${s.txCount}.`);
  L.push('');

  L.push('## Расходы по категориям');
  L.push('');
  if (s.byCategory.length) {
    L.push('| Категория | Сумма | Доля | Операций | Прошлый период | Изменение |');
    L.push('|---|---:|---:|---:|---:|---:|');
    for (const c of s.byCategory) {
      L.push(`| ${md(c.category.name)} | ${fmt(c.amount)} | ${Math.round(c.share * 100)}% | ${c.count} | ${fmt(c.prev)} | ${pct(pctChange(c.amount, c.prev))} |`);
    }
  } else L.push('Расходов не было.');
  L.push('');

  if (s.incomeByCategory.length) {
    L.push('## Доходы по источникам');
    L.push('');
    for (const c of s.incomeByCategory) L.push(`- ${md(c.category.name)}: ${fmt(c.amount)} (${c.count} оп.)`);
    L.push('');
  }

  const budgets = ctx.categories.filter((c) => c.kind === 'expense' && c.budget);
  L.push('## Бюджеты (месячные лимиты)');
  L.push('');
  if (budgets.length) {
    // Лимит пропорционально длине периода, если период не равен месяцу
    const periodDays = Math.round((startOfDay(period.to) - startOfDay(period.from)) / DAY) + 1;
    const k = periodDays / daysInMonth(period.from);
    const scale = k > 0.9 && k < 1.1 ? 1 : k;
    L.push(scale === 1 ? '' : `Лимиты пересчитаны на длину периода (${periodDays} дн.).\n`);
    L.push('| Категория | Потрачено | Лимит | Использовано | Статус |');
    L.push('|---|---:|---:|---:|---|');
    for (const c of budgets) {
      const spent = s.byCategory.find((x) => x.category.id === c.id)?.amount ?? 0;
      const lim = c.budget! * scale;
      const u = spent / lim;
      const st = u > 1 ? `превышен на ${fmt(spent - lim)}` : u >= 0.7 ? 'близко к лимиту' : 'в норме';
      L.push(`| ${md(c.name)} | ${fmt(spent)} | ${fmt(lim)} | ${Math.round(u * 100)}% | ${st} |`);
    }
  } else L.push('Лимиты не заданы.');
  L.push('');

  const states = ctx.debts.map((d) => debtState(d, ctx.txs, now));
  L.push('## Долги');
  L.push('');
  if (states.length) {
    for (const d of states) {
      const paidInPeriod = d.payments.filter((p) => p.date >= period.from && p.date <= period.to).reduce((a, p) => a + (p.debtAmount ?? 0), 0);
      L.push(
        `- ${md(d.debt.name)}: осталось ${fmt(d.left, d.debt.currency)} из ${fmt(d.debt.total, d.debt.currency)} (закрыто ${Math.round(d.pct * 100)}%), выплачено за период ${fmt(paidInPeriod, d.debt.currency)}` +
          (d.forecast ? `, прогноз закрытия — ${fmtDateFull(d.forecast)}` : d.left > 0 ? ', регулярных выплат пока нет' : ''),
      );
    }
    const f = overallForecast(states);
    L.push('');
    L.push(`Всего долгов: ${fmt(totalDebtCZK(states, ctx.rates))}${f ? `, при текущем темпе всё закроется к ${fmtDateFull(f)}` : ''}.`);
  } else L.push('Долгов нет.');
  L.push('');

  L.push('## Топ-10 трат');
  L.push('');
  const cat = new Map(ctx.categories.map((c) => [c.id, c]));
  const top = topExpenses(ctx, period, 10);
  if (top.length) {
    top.forEach(({ tx, czk }, i) => {
      L.push(`${i + 1}. ${fmtDate(tx.date)} — ${fmt(czk)} — ${md(tx.note || '(без описания)')} [${md(cat.get(tx.categoryId ?? '')?.name ?? '')}]`);
    });
  } else L.push('Нет трат.');
  L.push('');

  L.push('## Счета сейчас');
  L.push('');
  for (const a of ctx.accounts.filter((x) => !x.archived)) {
    L.push(`- ${md(a.name)}: ${fmt(ctx.balances.get(a.id) ?? 0, a.currency)}`);
  }
  L.push('');
  L.push('---');
  L.push('');
  L.push('Проанализируй мои траты и дай 3 конкретных совета.');
  return L.join('\n').replace(/\u00a0|\u202f/g, ' ');
}
