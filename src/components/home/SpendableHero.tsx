import { useState } from 'react';
import { motion } from 'framer-motion';
import { useData } from '../../hooks/useData';
import { spendableToday } from '../../lib/spendable';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { fmt, fmtNum } from '../../lib/money';
import { monthName, plural } from '../../lib/dates';
import { Sheet } from '../ui/Sheet';
import { ProgressBar } from '../ui/ProgressBar';

export function SpendableHero() {
  const data = useData();
  const [open, setOpen] = useState(false);
  const s = spendableToday({ accounts: data.accounts, txs: data.txs, recurring: data.recurring, rates: data.settings.rates });
  const negative = s.left < 0;
  const used = s.dailyLimit > 0 ? s.spentToday / s.dailyLimit : s.spentToday > 0 ? 1.01 : 0;

  return (
    <>
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        onClick={() => setOpen(true)}
        className="block w-full pt-3 text-left"
      >
        <div className="text-[15px] font-medium text-muted">
          {monthName(Date.now())[0].toUpperCase() + monthName(Date.now()).slice(1)} · ещё {s.daysLeft} {plural(s.daysLeft, 'день', 'дня', 'дней')}
        </div>
        <div className="mt-1 text-[17px] font-semibold">Можно тратить сегодня</div>
        <div className={`tnum mt-1 flex items-baseline gap-2 text-[56px] font-bold leading-none tracking-tight ${negative ? 'text-over' : ''}`}>
          <AnimatedNumber value={Math.round(s.left)} format={(v) => (v < 0 ? '−' : '') + fmtNum(Math.abs(v))} />
          <span className="text-[28px] font-semibold text-muted">Kč</span>
        </div>
        <div className="mt-3">
          <ProgressBar value={used} height={6} />
        </div>
        <div className="mt-2 text-[14px] text-muted">
          {negative
            ? `Перерасход на ${fmt(-s.left)} — завтрашний лимит станет меньше`
            : `Потрачено ${fmt(s.spentToday)} из ${fmt(s.dailyLimit)} на сегодня`}
        </div>
      </motion.button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Как считается">
        <div className="space-y-3 pb-4 text-[16px]">
          <Row label="Деньги на счетах" value={fmt(s.balance)} />
          <Row label="Потрачено сегодня (вернём в расчёт)" value={`+${fmt(s.spentToday)}`} />
          <Row label="Обязательные платежи до конца месяца" value={`−${fmt(s.upcoming)}`} />
          <Row label={`Осталось дней (с сегодняшним)`} value={`÷ ${s.daysLeft}`} />
          <div className="h-px bg-line" />
          <Row label="Лимит на сегодня" value={fmt(s.dailyLimit)} bold />
          <Row label="Уже потрачено сегодня" value={`−${fmt(s.spentToday)}`} />
          <Row label="Можно тратить сегодня" value={fmt(s.left)} bold />
          <p className="pt-2 text-[14px] text-muted">
            Переводы между счетами, регулярные платежи и выплаты долгов не съедают дневной лимит — они уже учтены в балансе.
            Отключить счёт из расчёта можно в Настройках → Счета.
          </p>
        </div>
      </Sheet>
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${bold ? 'font-bold' : ''}`}>
      <span className={bold ? '' : 'text-muted'}>{label}</span>
      <span className="tnum shrink-0">{value}</span>
    </div>
  );
}
