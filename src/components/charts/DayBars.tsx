import { motion } from 'framer-motion';
import { useState } from 'react';
import { fmt } from '../../lib/money';
import { fmtDate, weekday } from '../../lib/dates';
import type { DayPoint } from '../../lib/stats';

/** Столбцы трат по дням. Тап по столбцу — подсказка с суммой */
export function DayBars({ points, height = 150 }: { points: DayPoint[]; height?: number }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.expense));
  const avg = points.reduce((s, p) => s + p.expense, 0) / Math.max(1, points.length);
  const n = points.length;
  const W = 340;
  const slot = W / n;
  const bw = Math.max(2, Math.min(22, slot - 2));
  const labelEvery = n <= 8 ? 1 : n <= 16 ? 2 : 7;
  const sp = sel !== null ? points[sel] : null;
  return (
    <div>
      <div className="mb-2 h-10 text-[14px]">
        {sp ? (
          <>
            <div className="text-muted">{fmtDate(sp.day)}, {weekday(sp.day)}</div>
            <div className="tnum font-semibold">{fmt(sp.expense)}{sp.income ? <span className="text-income"> · +{fmt(sp.income)}</span> : null}</div>
          </>
        ) : (
          <>
            <div className="text-muted">В среднем за день</div>
            <div className="tnum font-semibold">{fmt(avg)}</div>
          </>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${height + 18}`} className="w-full overflow-visible" role="img" aria-label="Расходы по дням">
        <line x1={0} x2={W} y1={height - (avg / max) * height} y2={height - (avg / max) * height} stroke="var(--faint)" strokeDasharray="3 4" strokeWidth={1} />
        <line x1={0} x2={W} y1={height} y2={height} stroke="var(--line)" strokeWidth={1} />
        {points.map((p, i) => {
          const h = (p.expense / max) * height;
          const x = i * slot + (slot - bw) / 2;
          return (
            <g key={p.day} onClick={() => setSel(sel === i ? null : i)} style={{ cursor: 'pointer' }}>
              {/* Зона нажатия на всю высоту слота */}
              <rect x={i * slot} y={0} width={slot} height={height} fill="transparent" />
              <motion.rect
                x={x}
                width={bw}
                rx={Math.min(4, bw / 2)}
                fill={sel === i ? 'var(--fg)' : 'var(--accent)'}
                opacity={sel !== null && sel !== i ? 0.45 : 1}
                initial={{ height: 0, y: height }}
                animate={{ height: Math.max(h, p.expense > 0 ? 2 : 0), y: height - Math.max(h, p.expense > 0 ? 2 : 0) }}
                transition={{ type: 'spring', stiffness: 160, damping: 22, delay: i * 0.01 }}
              />
              {i % labelEvery === 0 && (
                <text x={i * slot + slot / 2} y={height + 14} textAnchor="middle" fontSize="10" fill="var(--muted)">
                  {n <= 8 ? weekday(p.day) : new Date(p.day).getDate()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
