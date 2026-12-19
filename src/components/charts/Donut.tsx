import { motion } from 'framer-motion';
import { fmt } from '../../lib/money';

export interface Slice {
  id: string;
  label: string;
  value: number;
  color: string;
}

/** Пончик: сегменты с зазором 2px, сумма в центре; подписи — в легенде рядом */
export function Donut({ slices, total, active, onSelect, size = 200 }: {
  slices: Slice[];
  total: number;
  active?: string | null;
  onSelect?: (id: string | null) => void;
  size?: number;
}) {
  const stroke = 26;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2 : 0;
  let offset = 0;
  const sel = slices.find((s) => s.id === active);
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label="Расходы по категориям">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        {slices.map((s, i) => {
          const len = total > 0 ? (s.value / total) * C : 0;
          const dash = Math.max(0, len - gap);
          const el = (
            <motion.circle
              key={s.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={active === s.id ? stroke + 6 : stroke}
              strokeDashoffset={-offset}
              initial={{ strokeDasharray: `0 ${C}` }}
              animate={{ strokeDasharray: `${dash} ${C - dash}`, opacity: active && active !== s.id ? 0.35 : 1 }}
              transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => onSelect?.(active === s.id ? null : s.id)}
              style={{ cursor: 'pointer' }}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="max-w-[60%] truncate text-[13px] text-muted">{sel ? sel.label : 'Расходы'}</div>
        <div className="tnum text-[24px] font-bold">{fmt(sel ? sel.value : total)}</div>
        {sel && total > 0 && <div className="text-[13px] text-muted">{Math.round((sel.value / total) * 100)}%</div>}
      </div>
    </div>
  );
}
