import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { fmt } from '../../lib/money';
import { fmtDate } from '../../lib/dates';

/** Линия общего баланса. Ведёшь пальцем — перекрестие и значение */
export function BalanceLine({ points, height = 140 }: { points: { day: number; balance: number }[]; height?: number }) {
  const [sel, setSel] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (points.length < 2) return <div className="py-6 text-center text-muted">Мало данных для графика</div>;
  const W = 340;
  const vals = points.map((p) => p.balance);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (max - min < 1) {
    max += 1;
    min -= 1;
  }
  const pad = (max - min) * 0.1;
  min -= pad;
  max += pad;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => height - ((v - min) / (max - min)) * height;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ');
  const area = `${d} L${W},${height} L0,${height} Z`;
  const last = points[points.length - 1];
  const sp = sel !== null ? points[sel] : last;

  const pick = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const i = Math.round(((clientX - r.left) / r.width) * (points.length - 1));
    setSel(Math.max(0, Math.min(points.length - 1, i)));
  };

  return (
    <div>
      <div className="mb-2 h-10 text-[14px]">
        <div className="text-muted">{sel !== null ? fmtDate(sp.day) : 'Сейчас'}</div>
        <div className="tnum font-semibold">{fmt(sp.balance)}</div>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none overflow-visible"
        role="img"
        aria-label="Баланс по дням"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
        onPointerUp={() => setTimeout(() => setSel(null), 1500)}
      >
        <defs>
          <linearGradient id="bl-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path d={area} fill="url(#bl-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} />
        <motion.path
          d={d}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
        {sel !== null && (
          <>
            <line x1={x(sel)} x2={x(sel)} y1={0} y2={height} stroke="var(--faint)" strokeWidth={1} />
            <circle cx={x(sel)} cy={y(sp.balance)} r={5} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />
          </>
        )}
      </svg>
    </div>
  );
}
