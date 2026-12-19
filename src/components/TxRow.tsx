import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { useRef } from 'react';
import { useData } from '../hooks/useData';
import type { Transaction } from '../db/types';
import { fmt } from '../lib/money';
import { dayLabel, fmtTime, startOfDay } from '../lib/dates';
import { ui } from '../lib/ui';
import { deleteTx, restoreTx } from '../db/repo';
import { feedback } from '../lib/feedback';
import { showToast } from './ui/toast';

const THRESHOLD = 90;

export function TxRow({ tx }: { tx: Transaction }) {
  const data = useData();
  const x = useMotionValue(0);
  // Палец только что тянул строку — следующий click не должен открывать редактор
  const dragging = useRef(false);
  const delOpacity = useTransform(x, [-THRESHOLD, -20, 0], [1, 0.4, 0]);
  const editOpacity = useTransform(x, [0, 20, THRESHOLD], [0, 0.4, 1]);
  const acc = data.accById.get(tx.accountId);
  const cat = tx.categoryId ? data.catById.get(tx.categoryId) : undefined;
  const to = tx.toAccountId ? data.accById.get(tx.toAccountId) : undefined;

  const onDragEnd = async (_: unknown, info: PanInfo) => {
    setTimeout(() => (dragging.current = false), 50);
    if (info.offset.x < -THRESHOLD) {
      feedback('delete');
      await animate(x, -500, { duration: 0.2 });
      const removed = await deleteTx(tx.id);
      if (removed) showToast({ content: <span>Удалено: {removed.note || cat?.name}</span>, onUndo: () => void restoreTx(removed) });
      return;
    }
    if (info.offset.x > THRESHOLD) {
      feedback('tap');
      ui.editTx(tx.id);
    }
    animate(x, 0, { type: 'spring', stiffness: 500, damping: 35 });
  };

  const title = tx.type === 'transfer' ? `${acc?.name} → ${to?.name}` : tx.note || cat?.name || 'Без описания';
  const sub = tx.type === 'transfer' ? tx.note || 'Перевод' : `${cat?.name ?? ''} · ${acc?.name ?? ''}`;
  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
      className="relative overflow-hidden"
    >
      <motion.div style={{ opacity: delOpacity }} className="absolute inset-0 flex items-center justify-end rounded-2xl bg-over/90 pr-5 font-semibold text-white">
        Удалить
      </motion.div>
      <motion.div style={{ opacity: editOpacity }} className="absolute inset-0 flex items-center rounded-2xl bg-accent/90 pl-5 font-semibold text-accent-ink">
        Изменить
      </motion.div>
      <motion.button
        type="button"
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.5}
        onDragStart={() => (dragging.current = true)}
        onDragEnd={onDragEnd}
        onClick={() => !dragging.current && ui.editTx(tx.id)}
        className="relative flex min-h-16 w-full items-center gap-3 bg-bg px-1 py-2 text-left"
      >
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-[21px]"
          style={{ background: `${cat?.color ?? '#888888'}26` }}
        >
          {tx.type === 'transfer' ? '🔁' : cat?.emoji ?? '•'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium">{title}</div>
          <div className="truncate text-[13px] text-muted">{sub}</div>
        </div>
        <div className="text-right">
          <div className={`tnum text-[16px] font-semibold ${tx.type === 'income' ? 'text-income' : tx.type === 'transfer' ? 'text-muted' : ''}`}>
            {sign}
            {fmt(tx.amount, acc?.currency)}
          </div>
          <div className="text-[12px] text-faint">{fmtTime(tx.date)}</div>
        </div>
      </motion.button>
    </motion.div>
  );
}

/** Лента, сгруппированная по дням */
export function TxList({ txs, empty }: { txs: Transaction[]; empty?: React.ReactNode }) {
  if (!txs.length) return <div className="py-8 text-center text-muted">{empty ?? 'Пока нет операций'}</div>;
  const groups: { day: number; items: Transaction[] }[] = [];
  for (const t of txs) {
    const day = startOfDay(t.date);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(t);
    else groups.push({ day, items: [t] });
  }
  return (
    <div>
      {groups.map((g) => (
        <div key={g.day}>
          <div className="sticky top-0 z-[1] bg-bg/85 px-1 py-1.5 text-[13px] font-semibold uppercase tracking-wide text-muted backdrop-blur">
            {dayLabel(g.day)}
          </div>
          {g.items.map((t) => (
            <TxRow key={t.id} tx={t} />
          ))}
        </div>
      ))}
    </div>
  );
}
