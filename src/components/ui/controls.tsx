import { motion } from 'framer-motion';
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { feedback } from '../../lib/feedback';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft' };

export function Button({ variant = 'primary', className = '', onClick, children, ...rest }: BtnProps) {
  const styles = {
    primary: 'bg-accent text-accent-ink font-semibold',
    soft: 'bg-card border border-line font-semibold',
    ghost: 'text-accent font-semibold',
    danger: 'bg-over/15 text-over font-semibold',
  }[variant];
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={`min-h-12 rounded-2xl px-4 text-[16px] disabled:opacity-40 ${styles} ${className}`}
      onClick={(e) => {
        feedback('tap');
        onClick?.(e);
      }}
      {...(rest as any)}
    >
      {children}
    </motion.button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, className = '' }: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={`relative flex rounded-2xl bg-card p-1 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="relative z-10 min-h-10 flex-1 rounded-xl px-2 text-[15px] font-semibold"
          onClick={() => {
            feedback('tap');
            onChange(o.value);
          }}
        >
          {value === o.value && (
            <motion.div
              layoutId={`seg-${options.map((x) => x.value).join()}`}
              className="absolute inset-0 -z-10 rounded-xl bg-solid shadow"
              transition={{ type: 'spring', stiffness: 500, damping: 38 }}
            />
          )}
          <span className={value === o.value ? '' : 'text-muted'}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 px-1 text-[13px] font-medium text-muted">{label}</div>
      {children}
      {hint && <div className="mt-1 px-1 text-[12px] text-faint">{hint}</div>}
    </label>
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-fg outline-none placeholder:text-faint focus:border-accent ${className}`}
      {...rest}
    />
  );
}

/** Ввод денег: десятичная клавиатура, запятая → точка */
export function MoneyInput({ value, onChange, className = '', ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Input
      inputMode="decimal"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
      className={`tnum ${className}`}
      {...rest}
    />
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button
      type="button"
      className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
      onClick={() => {
        feedback('tap');
        onChange(!checked);
      }}
    >
      <div>
        <div className="text-[16px]">{label}</div>
        {hint && <div className="text-[13px] text-muted">{hint}</div>}
      </div>
      <div className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-faint/50'}`}>
        <motion.div
          className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow"
          animate={{ left: checked ? 22 : 2 }}
          transition={{ type: 'spring', stiffness: 700, damping: 35 }}
        />
      </div>
    </button>
  );
}

/** Чип выбора (счёт, категория) */
export function Chip({ active, onClick, children, color }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  // Выбранный чип прокручиваем в видимую часть ленты
  useEffect(() => {
    const el = ref.current;
    const row = el?.parentElement;
    if (!active || !el || !row) return;
    const left = el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2;
    row.scrollTo({ left, behavior: 'smooth' });
  }, [active]);
  return (
    <motion.button
      ref={ref}
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={() => {
        feedback('tap');
        onClick?.();
      }}
      className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[15px] font-medium transition-colors ${
        active ? 'border-transparent text-accent-ink' : 'border-line bg-card'
      }`}
      style={active ? { background: color ?? 'var(--accent)' } : undefined}
    >
      {children}
    </motion.button>
  );
}

export function ListRow({ icon, title, subtitle, right, onClick }: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={onClick ? { scale: 0.98 } : undefined}
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
    >
      {icon && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-[20px]">{icon}</div>}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px]">{title}</div>
        {subtitle && <div className="truncate text-[13px] text-muted">{subtitle}</div>}
      </div>
      {right}
      {onClick && <span className="text-faint">›</span>}
    </motion.button>
  );
}
