import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { db } from '../../db/db';
import { MoneyInput } from '../../components/ui/controls';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { spentByCategory, monthProgress } from '../../lib/budgets';
import { endOfMonth, startOfMonth } from '../../lib/dates';
import { fmt } from '../../lib/money';
import { Group, PageHeader } from './common';
import { CategorySheet, type CategoryQuery } from '../../components/CategorySheet';

export function BudgetsPage() {
  const data = useData();
  const now = Date.now();
  const spent = spentByCategory(data.txs, data.allAccounts, data.settings.rates, startOfMonth(now), endOfMonth(now));
  const [q, setQ] = useState<CategoryQuery | null>(null);
  const cats = data.categories.filter((c) => c.kind === 'expense');
  const total = cats.reduce((s, c) => s + (c.budget ?? 0), 0);
  return (
    <div>
      <PageHeader title="Бюджеты" />
      <p className="mb-4 px-1 text-muted">
        Лимит на месяц в кронах. Зелёный до 70%, жёлтый до 100%, красный — перерасход. Вертикальная черта — сколько прошло месяца.
        {total > 0 && <> Всего лимитов: <b className="text-fg">{fmt(total)}</b>.</>}
      </p>
      <Group>
        {cats.map((c) => (
          <BudgetRow key={c.id} id={c.id} onOpen={() => setQ({ categoryId: c.id, from: startOfMonth(now), to: endOfMonth(now) })} spent={spent.get(c.id) ?? 0} />
        ))}
      </Group>
      <CategorySheet q={q} onClose={() => setQ(null)} />
    </div>
  );
}

function BudgetRow({ id, spent, onOpen }: { id: string; spent: number; onOpen: () => void }) {
  const { catById } = useData();
  const c = catById.get(id)!;
  const [v, setV] = useState(c.budget ? String(c.budget) : '');
  const commit = () => {
    const n = parseFloat(v);
    void db.categories.update(id, { budget: n > 0 ? n : undefined });
  };
  return (
    <div className="py-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <div className="truncate font-medium">{c.emoji} {c.name}</div>
          <div className="tnum text-[13px] text-muted">потрачено {fmt(spent)}</div>
        </button>
        <MoneyInput value={v} onChange={setV} onBlur={commit} placeholder="—" className="!min-h-11 w-28 text-right" />
      </div>
      {c.budget ? (
        <div className="mt-2">
          <ProgressBar value={spent / c.budget} marker={monthProgress()} height={6} />
        </div>
      ) : null}
    </div>
  );
}
