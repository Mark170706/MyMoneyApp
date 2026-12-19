import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { checkPin } from '../lib/pin';
import { feedback } from '../lib/feedback';
import { resetAll } from '../db/repo';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

/** Цифровая клавиатура для ввода PIN; используется и для замка, и для установки */
export function PinPad({ title, subtitle, onDone, error }: { title: string; subtitle?: string; onDone: (pin: string) => void; error?: number }) {
  const [pin, setPin] = useState('');
  useEffect(() => {
    if (error) setPin('');
  }, [error]);
  const press = (k: string) => {
    if (!k) return;
    feedback('tap');
    if (k === '⌫') return setPin(pin.slice(0, -1));
    const next = (pin + k).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => onDone(next), 120);
  };
  return (
    <div className="flex flex-col items-center">
      <div className="text-[22px] font-semibold">{title}</div>
      {subtitle && <div className="mt-1 text-muted">{subtitle}</div>}
      <motion.div key={error} animate={error ? { x: [0, -14, 14, -8, 8, 0] } : undefined} transition={{ duration: 0.4 }} className="my-8 flex gap-4">
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            animate={{ scale: pin.length > i ? 1.15 : 1 }}
            className={`h-4 w-4 rounded-full border-2 ${error ? 'border-over' : 'border-fg'} ${pin.length > i ? (error ? 'bg-over' : 'bg-fg') : ''}`}
          />
        ))}
      </motion.div>
      <div className="grid grid-cols-3 gap-5">
        {KEYS.map((k, i) => (
          <motion.button
            key={i}
            type="button"
            whileTap={k ? { scale: 0.88 } : undefined}
            onClick={() => press(k)}
            className={`h-[76px] w-[76px] rounded-full text-[30px] font-light ${k && k !== '⌫' ? 'glass' : ''}`}
            aria-label={k === '⌫' ? 'Стереть' : k}
          >
            {k}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

export function PinLock({ hash, onUnlock }: { hash: string; onUnlock: () => void }) {
  const [err, setErr] = useState(0);
  return (
    <div className="app-glow fixed inset-0 z-[80] flex flex-col items-center justify-center bg-bg pt-safe pb-safe">
      <div className="mb-6 text-[44px]">🔒</div>
      <PinPad
        title="Кошелёк Марка"
        subtitle="Введи PIN-код"
        error={err}
        onDone={async (p) => {
          if (await checkPin(p, hash)) {
            feedback('success');
            onUnlock();
          } else {
            feedback('warn');
            setErr((e) => e + 1);
          }
        }}
      />
      <button
        className="mt-8 min-h-11 text-[15px] text-muted"
        onClick={async () => {
          if (confirm('Сбросить PIN можно только вместе со всеми данными. Потом их можно восстановить из JSON-бэкапа. Удалить всё?')) {
            await resetAll();
            onUnlock();
          }
        }}
      >
        Забыл PIN
      </button>
    </div>
  );
}
