import { motion } from 'framer-motion';
import { useState } from 'react';
import { useData } from '../hooks/useData';
import { db } from '../db/db';
import { updateSettings } from '../db/repo';
import { Button, Field, MoneyInput } from '../components/ui/controls';
import { CURRENCY_SYMBOL } from '../lib/money';
import { celebrate } from '../components/ui/confetti';

/** Первый запуск: стартовые остатки на счетах */
export function Onboarding() {
  const { accounts } = useData();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);

  const finish = async () => {
    await db.transaction('rw', db.accounts, db.settings, async () => {
      for (const a of accounts) {
        const v = parseFloat(vals[a.id] ?? '');
        if (isFinite(v)) await db.accounts.update(a.id, { initialBalance: v });
      }
      await updateSettings({ onboarded: true });
    });
    celebrate();
  };

  return (
    <div className="app-glow fixed inset-0 z-[60] overflow-y-auto bg-bg">
      <div className="mx-auto flex min-h-full max-w-[500px] flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-safe">
        {step === 0 ? (
          <motion.div key="s0" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-1 flex-col justify-center">
            <motion.div
              className="mb-6 text-[72px]"
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.1 }}
            >
              👛
            </motion.div>
            <h1 className="text-[40px] font-bold leading-tight tracking-tight">Кошелёк Марка</h1>
            <p className="mt-3 text-[18px] text-muted">
              Трата за 5 секунд: нажми <b className="text-accent">+</b> и напиши «кебаб 180». Остальное приложение сделает само.
            </p>
            <ul className="mt-6 space-y-3 text-[16px]">
              <li>💡 «Можно тратить сегодня» считается от баланса и обязательных платежей</li>
              <li>🔒 Данные только на этом телефоне, без аккаунтов</li>
              <li>💾 Раз в неделю напомню сделать бэкап</li>
            </ul>
            <div className="flex-1" />
            <Button className="mt-8 w-full" onClick={() => setStep(1)}>
              Начать
            </Button>
          </motion.div>
        ) : (
          <motion.div key="s1" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="flex flex-1 flex-col pt-10">
            <h1 className="text-[32px] font-bold tracking-tight">Сколько сейчас денег?</h1>
            <p className="mt-2 text-muted">Введи текущие остатки. Можно пропустить и поправить потом в настройках.</p>
            <div className="mt-6 space-y-4">
              {accounts.map((a) => (
                <Field key={a.id} label={`${a.emoji} ${a.name}, ${CURRENCY_SYMBOL[a.currency]}`}>
                  <MoneyInput value={vals[a.id] ?? ''} onChange={(v) => setVals({ ...vals, [a.id]: v })} placeholder="0" />
                </Field>
              ))}
            </div>
            <div className="flex-1" />
            <Button className="mt-8 w-full" onClick={finish}>
              Готово
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
