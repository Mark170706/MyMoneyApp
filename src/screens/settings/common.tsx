import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { ui } from '../../lib/ui';

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 mt-1">
      <button className="-ml-1 flex min-h-11 items-center gap-1 text-[17px] text-accent" onClick={() => ui.openSettings(null)}>
        ‹ Настройки
      </button>
      <div className="flex items-center justify-between">
        <h1 className="text-[32px] font-bold tracking-tight">{title}</h1>
        {action}
      </div>
    </div>
  );
}

export function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mb-5">
      {title && <div className="mb-1.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</div>}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass divide-y divide-line rounded-[20px] px-4"
      >
        {children}
      </motion.div>
      {footer && <div className="mt-1.5 px-1 text-[13px] text-muted">{footer}</div>}
    </div>
  );
}

export const EMOJIS = ['💳', '💵', '🏦', '🇺🇦', '🇨🇿', '💰', '🪙', '🏠', '🛒', '🍔', '🍕', '☕️', '🚇', '🚕', '⛽️', '📱', '💻', '💪', '💊', '🎮', '🎬', '🍺', '🎁', '👕', '✂️', '🐶', '📚', '✈️', '🧾', '🚨', '📦', '💼', '❤️', '✨', '🎓', '🔧', '🧴', '🚬', '🎵', '🏥'];
export const COLORS = ['#3ddc97', '#4cc3ff', '#7c8cff', '#b48cff', '#ff8ab0', '#ff5c8a', '#ff6b6b', '#ff8a4c', '#ffd24c', '#9be15d', '#2dd4bf', '#9aa5a1'];

export function EmojiPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-1.5">
      {EMOJIS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => onChange(e)}
          className={`flex aspect-square items-center justify-center rounded-xl text-[22px] ${value === e ? 'bg-accent/30 ring-2 ring-accent' : 'bg-card'}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-10 w-10 rounded-full ${value === c ? 'ring-2 ring-fg ring-offset-2 ring-offset-bg2' : ''}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}
