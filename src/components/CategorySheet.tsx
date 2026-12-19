import { useData } from '../hooks/useData';
import { Sheet } from './ui/Sheet';
import { TxList } from './TxRow';
import { ProgressBar } from './ui/ProgressBar';
import { accMap, txCZK } from '../lib/balances';
import { fmt } from '../lib/money';
import { fmtDate } from '../lib/dates';
import { monthProgress } from '../lib/budgets';

export interface CategoryQuery {
  categoryId: string;
  from: number;
  to: number;
}

/** Операции категории за период */
export function CategorySheet({ q, onClose }: { q: CategoryQuery | null; onClose: () => void }) {
  const data = useData();
  const cat = q ? data.catById.get(q.categoryId) : undefined;
  const txs = q ? data.txs.filter((t) => t.categoryId === q.categoryId && t.date >= q.from && t.date <= q.to) : [];
  const accs = accMap(data.allAccounts);
  const total = txs.reduce((s, t) => s + txCZK(t, accs, data.settings.rates), 0);
  return (
    <Sheet open={!!q && !!cat} onClose={onClose} full title={cat ? `${cat.emoji} ${cat.name}` : ''}>
      {q && cat && (
        <>
          <div className="mb-3 text-muted">
            {fmtDate(q.from)} — {fmtDate(q.to)} · {txs.length} оп.
          </div>
          <div className="tnum mb-3 text-[34px] font-bold">{fmt(total)}</div>
          {cat.budget ? (
            <div className="mb-4">
              <ProgressBar value={total / cat.budget} marker={monthProgress()} />
              <div className="mt-1 text-[13px] text-muted">
                Лимит {fmt(cat.budget)} в месяц · отметка — сколько месяца прошло
              </div>
            </div>
          ) : null}
          <TxList txs={txs} empty="Нет операций за период" />
        </>
      )}
    </Sheet>
  );
}
