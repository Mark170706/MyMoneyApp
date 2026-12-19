import { AnimatePresence, motion } from 'framer-motion';
import { useData } from '../../hooks/useData';
import { Card } from '../ui/Card';
import { Button } from '../ui/controls';
import { ProgressBar } from '../ui/ProgressBar';
import { accMap, isDailySpend, txCZK } from '../../lib/balances';
import { budgetRows, monthProgress } from '../../lib/budgets';
import { detectHabits, needsBackup, weekSummary } from '../../lib/insights';
import { DAY, daysInMonth, diffDays, endOfMonth, monthKey, startOfDay, startOfMonth, startOfWeek, fmtDate } from '../../lib/dates';
import { fmt } from '../../lib/money';
import { payRecurring, updateSettings, deleteTx } from '../../db/repo';
import { ui } from '../../lib/ui';
import { feedback } from '../../lib/feedback';
import { showToast } from '../ui/toast';
import { downloadBackup } from '../../lib/exportData';
import type { Recurring } from '../../db/types';

export function TodayWeek() {
  const data = useData();
  const accs = accMap(data.allAccounts);
  const now = Date.now();
  const sum = (from: number) =>
    data.txs.filter((t) => t.date >= from && t.type === 'expense').reduce((s, t) => s + txCZK(t, accs, data.settings.rates), 0);
  const today = sum(startOfDay(now));
  const week = sum(startOfWeek(now));
  const daily = data.txs.filter((t) => t.date >= startOfWeek(now) && isDailySpend(t)).length;
  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <Card delay={0.05} className="!p-4">
        <div className="text-[14px] text-muted">Сегодня</div>
        <div className="tnum mt-1 text-[24px] font-bold">{fmt(today)}</div>
      </Card>
      <Card delay={0.1} className="!p-4">
        <div className="text-[14px] text-muted">Эта неделя</div>
        <div className="tnum mt-1 text-[24px] font-bold">{fmt(week)}</div>
        <div className="text-[12px] text-faint">{daily} трат</div>
      </Card>
    </div>
  );
}

/** Дата платежа в текущем месяце */
export const dueDate = (r: Recurring, now = Date.now()) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), Math.min(r.day, daysInMonth(now))).getTime();
};

export function RecurringReminders() {
  const data = useData();
  const now = Date.now();
  const mk = monthKey(now);
  const due = data.recurring
    .filter((r) => r.active && r.lastPaid !== mk && diffDays(now, dueDate(r, now)) <= 3)
    .sort((a, b) => a.day - b.day);
  if (!due.length) return null;
  return (
    <div className="mt-3 space-y-3">
      <AnimatePresence>
        {due.map((r) => {
          const days = diffDays(now, dueDate(r, now));
          const acc = data.accById.get(r.accountId);
          const when = days < 0 ? `просрочен на ${-days} дн.` : days === 0 ? 'сегодня' : days === 1 ? 'завтра' : `через ${days} дн.`;
          return (
            <motion.div key={r.id} layout exit={{ opacity: 0, scale: 0.9, height: 0 }}>
              <Card className={`flex items-center gap-3 ${days < 0 ? '!border-over/50' : days === 0 ? '!border-warn/50' : ''}`}>
                <div className="text-[28px]">{r.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{r.name}</div>
                  <div className={`text-[14px] ${days < 0 ? 'text-over' : 'text-muted'}`}>
                    {fmt(r.amount, acc?.currency)} · {when}
                  </div>
                </div>
                <Button
                  className="min-h-11 shrink-0 px-3 text-[15px]"
                  onClick={async () => {
                    const tx = await payRecurring(r);
                    feedback('success');
                    showToast({ content: <span>✅ {r.name} оплачено</span>, onUndo: () => void deleteTx(tx.id) });
                  }}
                >
                  Оплачено
                </Button>
              </Card>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function Dismiss({ k, days = 7 }: { k: string; days?: number }) {
  const { settings } = useData();
  return (
    <button
      type="button"
      aria-label="Скрыть"
      className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-faint"
      onClick={() => {
        feedback('tap');
        void updateSettings({ dismissed: { ...settings.dismissed, [k]: Date.now() + days * DAY } });
      }}
    >
      ✕
    </button>
  );
}

export function InsightCards() {
  const data = useData();
  const now = Date.now();
  const visible = (k: string) => !(data.settings.dismissed[k] > now);
  const ctx = { txs: data.txs, accounts: data.allAccounts, categories: data.categories, rates: data.settings.rates, now };
  const habits = detectHabits(ctx).filter((i) => visible(i.key));
  const isSunday = new Date(now).getDay() === 0;
  const weekKey = `week-${startOfWeek(now)}`;
  const week = isSunday && visible(weekKey) ? weekSummary(ctx) : null;
  const backup = needsBackup(data.settings.lastBackupAt, data.txs.length > 0, now) && visible('backup');

  return (
    <div className="mt-3 space-y-3 empty:hidden">
      {week && (
        <Card className="bg-gradient-to-br from-accent/20 to-transparent">
          <div className="flex items-start justify-between">
            <div className="text-[18px] font-bold">🗓 Итоги недели</div>
            <Dismiss k={weekKey} days={2} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div>
              <div className="text-[13px] text-muted">Заработал</div>
              <div className="tnum text-[20px] font-bold text-income">+{fmt(week.income)}</div>
            </div>
            <div>
              <div className="text-[13px] text-muted">Потратил</div>
              <div className="tnum text-[20px] font-bold">{fmt(week.expense)}</div>
            </div>
          </div>
          <div className="mt-3 space-y-1 text-[15px]">
            {week.best && (
              <div>
                👍 Лучше всего: {week.best.category.emoji} {week.best.category.name} ({fmt(week.best.delta, 'CZK', { sign: true })} к прошлой)
              </div>
            )}
            {week.worst && (
              <div>
                👀 Хуже всего: {week.worst.category.emoji} {week.worst.category.name} ({fmt(week.worst.delta, 'CZK', { sign: true })})
              </div>
            )}
            <div>🧾 На долги за неделю: {fmt(week.debtPaid)}</div>
          </div>
          <Button variant="soft" className="mt-3 w-full" onClick={() => ui.openReport()}>
            Отчёт для Claude
          </Button>
        </Card>
      )}

      {habits.map((h) => (
        <Card key={h.key} className="flex items-start gap-3">
          <div className="text-[26px]">{h.emoji}</div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{h.title}</div>
            <div className="text-[14px] text-muted">{h.text}</div>
          </div>
          <Dismiss k={h.key} />
        </Card>
      ))}

      {backup && (
        <Card className="flex items-center gap-3">
          <div className="text-[26px]">💾</div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Пора сделать бэкап</div>
            <div className="text-[14px] text-muted">
              {data.settings.lastBackupAt ? `Последний ${fmtDate(data.settings.lastBackupAt)}` : 'Данные есть только на телефоне'}
            </div>
          </div>
          <Button className="min-h-11 shrink-0 px-3 text-[15px]" onClick={() => void downloadBackup()}>
            Сохранить
          </Button>
        </Card>
      )}
    </div>
  );
}

export function BudgetsNearLimit({ onOpen }: { onOpen: (categoryId: string) => void }) {
  const data = useData();
  const rows = budgetRows(data.categories, data.txs, data.allAccounts, data.settings.rates).slice(0, 3);
  const prog = monthProgress();
  if (!rows.length) {
    return (
      <Card>
        <div className="font-semibold">Бюджеты не заданы</div>
        <div className="mt-1 text-[14px] text-muted">Поставь месячный лимит, например на фастфуд, — буду предупреждать заранее.</div>
        <Button variant="soft" className="mt-3 w-full" onClick={() => ui.openSettings('budgets')}>
          Задать лимиты
        </Button>
      </Card>
    );
  }
  return (
    <Card className="space-y-4">
      {rows.map((r) => (
        <button key={r.category.id} type="button" className="block w-full text-left" onClick={() => onOpen(r.category.id)}>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="truncate font-medium">
              {r.category.emoji} {r.category.name}
            </span>
            <span className="tnum shrink-0 text-[14px] text-muted">
              <b className="text-fg">{fmt(r.spent)}</b> / {fmt(r.budget)}
            </span>
          </div>
          <ProgressBar value={r.pct} marker={prog} />
          {r.level !== 'ok' || r.aheadOfPace ? (
            <div className={`mt-1 text-[12px] ${r.level === 'over' ? 'text-over' : 'text-warn'}`}>
              {r.level === 'over' ? `Превышено на ${fmt(r.spent - r.budget)}` : r.aheadOfPace ? 'Тратишь быстрее, чем идёт месяц' : `Осталось ${fmt(r.budget - r.spent)}`}
            </div>
          ) : null}
        </button>
      ))}
    </Card>
  );
}

/** Период для листа категории на главной */
export const thisMonth = () => ({ from: startOfMonth(Date.now()), to: endOfMonth(Date.now()) });
