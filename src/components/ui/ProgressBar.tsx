import { motion } from 'framer-motion';
import { budgetLevel, LEVEL_COLOR } from '../../lib/budgets';

/** Прогресс 0..1+; цвет по порогам 70% / 100%, или явно заданный */
export function ProgressBar({ value, color, height = 8, marker }: { value: number; color?: string; height?: number; marker?: number }) {
  const c = color ?? LEVEL_COLOR[budgetLevel(value)];
  return (
    <div className="relative w-full overflow-hidden rounded-full bg-line" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: c, boxShadow: `0 0 12px ${c}55` }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 22, mass: 0.8 }}
      />
      {marker !== undefined && (
        <div className="absolute top-0 h-full w-[2px] bg-fg/40" style={{ left: `${Math.min(1, marker) * 100}%` }} />
      )}
    </div>
  );
}
