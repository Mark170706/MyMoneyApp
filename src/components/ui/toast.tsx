import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';

export interface ToastItem {
  id: number;
  content: ReactNode;
  /** мс; 0 — пока не закроют */
  duration: number;
  onUndo?: () => void;
  onTap?: () => void;
  tone?: 'default' | 'warn' | 'over';
}

let items: ToastItem[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function showToast(t: Omit<ToastItem, 'id' | 'duration'> & { duration?: number }) {
  const item: ToastItem = { duration: 5000, ...t, id: ++seq };
  // Одновременно показываем не больше двух
  items = [...items.slice(-1), item];
  emit();
  return item.id;
}
export function dismissToast(id: number) {
  items = items.filter((i) => i.id !== id);
  emit();
}

const useToasts = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => items,
  );

function Toast({ t }: { t: ToastItem }) {
  useEffect(() => {
    if (!t.duration) return;
    const h = setTimeout(() => dismissToast(t.id), t.duration);
    return () => clearTimeout(h);
  }, [t]);
  const ring = t.tone === 'over' ? 'border-over/60' : t.tone === 'warn' ? 'border-warn/60' : 'border-line';
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -30, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 34 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.8, bottom: 0.1 }}
      onDragEnd={(_, i) => i.offset.y < -30 && dismissToast(t.id)}
      className={`glass-strong pointer-events-auto relative overflow-hidden rounded-[20px] border ${ring}`}
    >
      <div className="flex items-center gap-3 p-3 pl-4">
        <button className="min-w-0 flex-1 text-left" onClick={() => { t.onTap?.(); if (t.onTap) dismissToast(t.id); }}>
          {t.content}
        </button>
        {t.onUndo && (
          <button
            className="min-h-11 shrink-0 rounded-xl bg-card px-3 text-[15px] font-semibold text-accent"
            onClick={() => {
              t.onUndo?.();
              dismissToast(t.id);
            }}
          >
            Отменить
          </button>
        )}
      </div>
      {t.duration > 0 && (
        <motion.div
          className="absolute bottom-0 left-0 h-[3px] bg-accent/70"
          initial={{ width: '100%' }}
          animate={{ width: '0%' }}
          transition={{ duration: t.duration / 1000, ease: 'linear' }}
        />
      )}
    </motion.div>
  );
}

export function ToastHost() {
  const list = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto flex max-w-[500px] flex-col gap-2 px-3 pt-safe">
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <Toast key={t.id} t={t} />
        ))}
      </AnimatePresence>
    </div>
  );
}
