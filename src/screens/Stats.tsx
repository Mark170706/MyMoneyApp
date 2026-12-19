import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useData } from '../hooks/useData';
import { Card, SectionTitle } from '../components/ui/Card';
import { Button, Field, Input, Segmented } from '../components/ui/controls';
import { Donut, type Slice } from '../components/charts/Donut';
import { DayBars } from '../components/charts/DayBars';
import { BalanceLine } from '../components/charts/BalanceLine';
import { CategorySheet, type CategoryQuery } from '../components/CategorySheet';
import { balanceLine, byDay, pctChange, periodStats } from '../lib/stats';
import {
  addDays, addMonths, endOfDay, endOfMonth, endOfWeek, fmtDate, fromInputDate, monthName, previousPeriod,
  startOfDay, startOfMonth, startOfWeek, toInputDate, type Period,
} from '../lib/dates';
import { fmt } from '../lib/money';
import { ui } from '../lib/ui';
import { buildCSV, saveFile } from '../lib/exportData';
import { TxList } from '../components/TxRow';

type Kind = 'week' | 'month' | 'custom';
const MAX_SLICES = 6;

function Delta({ cur, prev, invert }: { cur: number; prev: number; invert?: boolean }) {
  const p = pctChange(cur, prev);
  if (p === null) return <span className="text-faint">нет данных для сравнения</span>;
  const good = invert ? p > 0 : p < 0;
  return (
    <span className={Math.abs(p) < 1 ? 'text-muted' : good ? 'text-ok' : 'text-over'}>
      {p > 0 ? '▲' : p < 0 ? '▼' : ''} {Math.abs(Math.round(p))}% к прошлому
    </span>
  );
}

export function Stats() {
  const data = useData();
  const [kind, setKind] = useState<Kind>('month');
  const [offset, setOffset] = useState(0);
  const [custom, setCustom] = useState({ from: toInputDate(addDays(Date.now(), -29)), to: toInputDate(Date.now()) });
  const [active, setActive] = useState<string | null>(null);
  const [q, setQ] = useState<CategoryQuery | null>(null);
  const [showAll, setShowAll] = useState(false);

  const period: Period = useMemo(() => {
    const now = Date.now();
    if (kind === 'week') {
      const s = startOfWeek(addDays(now, offset * 7));
      return { from: s, to: endOfWeek(s) };
    }
    if (kind === 'month') {
      const m = addMonths(startOfMonth(now), offset);
      return { from: startOfMonth(m), to: endOfMonth(m) };
    }
    const a = startOfDay(fromInputDate(custom.from));
    const b = endOfDay(fromInputDate(custom.to));
    return a <= b ? { from: a, to: b } : { from: startOfDay(b), to: endOfDay(a) };
  }, [kind, offset, custom]);
  const prev = previousPeriod(period, kind);

  const ctx = { txs: data.txs, accounts: data.allAccounts, categories: data.allCategories, rates: data.settings.rates };
  const s = useMemo(() => periodStats(ctx, period, prev), [data, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => byDay(ctx, period), [data, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const line = useMemo(() => balanceLine(ctx, period), [data, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevStats = useMemo(() => periodStats(ctx, prev, previousPeriod(prev, kind)), [data, prev.from]); // eslint-disable-line react-hooks/exhaustive-deps

  // Топ-6 категорий + «Остальное», чтобы цвета оставались различимыми
  const slices: Slice[] = s.byCategory.slice(0, MAX_SLICES).map((c) => ({ id: c.category.id, label: c.category.name, value: c.amount, color: c.category.color }));
  const rest = s.byCategory.slice(MAX_SLICES).reduce((a, c) => a + c.amount, 0);
  if (rest > 0) slices.push({ id: '__rest', label: 'Остальное', value: rest, color: 'var(--faint)' });

  const title =
    kind === 'week'
      ? `${fmtDate(period.from)} — ${fmtDate(period.to)}`
      : kind === 'month'
        ? `${monthName(period.from)[0].toUpperCase()}${monthName(period.from).slice(1)} ${new Date(period.from).getFullYear()}`
        : `${fmtDate(period.from)} — ${fmtDate(period.to)}`;

  const periodTxs = data.txs.filter((t) => t.date >= period.from && t.date <= period.to);
  const exportCSV = () =>
    saveFile(`koshelek-${toInputDate(period.from)}_${toInputDate(period.to)}.csv`, buildCSV(periodTxs, data.accById, data.catById), 'text/csv');

  return (
    <div>
      <h1 className="mb-3 mt-2 text-[34px] font-bold tracking-tight">Статистика</h1>
      <Segmented
        value={kind}
        onChange={(k) => {
          setKind(k);
          setOffset(0);
          setActive(null);
        }}
        options={[
          { value: 'week', label: 'Неделя' },
          { value: 'month', label: 'Месяц' },
          { value: 'custom', label: 'Период' },
        ]}
      />

      {kind === 'custom' ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="С"><Input type="date" value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /></Field>
          <Field label="По"><Input type="date" value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></Field>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <button className="h-11 w-11 rounded-full bg-card text-[22px]" aria-label="Назад" onClick={() => setOffset(offset - 1)}>‹</button>
          <motion.div key={title} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-[17px] font-semibold">
            {title}
          </motion.div>
          <button className="h-11 w-11 rounded-full bg-card text-[22px] disabled:opacity-30" aria-label="Вперёд" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}>›</button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card className="!p-4">
          <div className="text-[14px] text-muted">Расходы</div>
          <div className="tnum mt-1 text-[22px] font-bold">{fmt(s.expense)}</div>
          <div className="mt-0.5 text-[12px]"><Delta cur={s.expense} prev={prevStats.expense} /></div>
        </Card>
        <Card className="!p-4" delay={0.05}>
          <div className="text-[14px] text-muted">Доходы</div>
          <div className="tnum mt-1 text-[22px] font-bold text-income">{fmt(s.income)}</div>
          <div className="mt-0.5 text-[12px]"><Delta cur={s.income} prev={prevStats.income} invert /></div>
        </Card>
      </div>
      <Card className="mt-3 flex items-center justify-between !py-3" delay={0.1}>
        <span className="text-muted">Итог периода</span>
        <span className={`tnum text-[18px] font-bold ${s.net < 0 ? 'text-over' : 'text-income'}`}>{fmt(s.net, 'CZK', { sign: true })}</span>
      </Card>

      <SectionTitle>По категориям</SectionTitle>
      <Card>
        {s.byCategory.length ? (
          <>
            <Donut slices={slices} total={s.expense} active={active} onSelect={setActive} />
            <div className="mt-4 divide-y divide-line">
              {s.byCategory.map((c, i) => {
                const p = pctChange(c.amount, c.prev);
                const color = i < MAX_SLICES ? c.category.color : 'var(--faint)';
                return (
                  <button
                    key={c.category.id}
                    type="button"
                    onClick={() => setQ({ categoryId: c.category.id, ...period })}
                    className={`flex min-h-14 w-full items-center gap-3 py-2 text-left transition-opacity ${active && active !== c.category.id && !(active === '__rest' && i >= MAX_SLICES) ? 'opacity-40' : ''}`}
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
                    <span className="text-[20px]">{c.category.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{c.category.name}</div>
                      <div className="text-[12px] text-muted">
                        {Math.round(c.share * 100)}% · {c.count} оп.
                        {p !== null && (
                          <span className={p > 0 ? 'text-over' : 'text-ok'}> · {p > 0 ? '+' : ''}{Math.round(p)}%</span>
                        )}
                      </div>
                    </div>
                    <span className="tnum font-semibold">{fmt(c.amount)}</span>
                    <span className="text-faint">›</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="py-8 text-center text-muted">Расходов за период нет</div>
        )}
      </Card>

      {s.incomeByCategory.length > 0 && (
        <>
          <SectionTitle>Доходы</SectionTitle>
          <Card className="divide-y divide-line !py-1">
            {s.incomeByCategory.map((c) => (
              <button key={c.category.id} type="button" onClick={() => setQ({ categoryId: c.category.id, ...period })} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                <span className="text-[20px]">{c.category.emoji}</span>
                <span className="flex-1">{c.category.name}</span>
                <span className="tnum font-semibold text-income">+{fmt(c.amount)}</span>
              </button>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Траты по дням</SectionTitle>
      <Card><DayBars points={days} /></Card>

      <SectionTitle>Баланс</SectionTitle>
      <Card><BalanceLine points={line} /></Card>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button onClick={() => ui.openReport(period)}>✨ Для Claude</Button>
        <Button variant="soft" onClick={exportCSV}>⬇️ CSV</Button>
      </div>

      <SectionTitle
        action={<button className="min-h-10 px-1 text-[15px] text-accent" onClick={() => setShowAll(!showAll)}>{showAll ? 'Свернуть' : 'Показать'}</button>}
      >
        Операции · {periodTxs.length}
      </SectionTitle>
      {showAll && <TxList txs={periodTxs} />}

      <CategorySheet q={q} onClose={() => setQ(null)} />
    </div>
  );
}
