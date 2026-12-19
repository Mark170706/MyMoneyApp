import { useEffect, useState } from 'react';
import { useData } from '../hooks/useData';
import { TxList } from '../components/TxRow';
import { SectionTitle } from '../components/ui/Card';
import { ui } from '../lib/ui';
import { feedback } from '../lib/feedback';
import { SpendableHero } from '../components/home/SpendableHero';
import { AccountsCarousel } from '../components/home/AccountsCarousel';
import { BudgetsNearLimit, InsightCards, RecurringReminders, TodayWeek, thisMonth } from '../components/home/HomeCards';
import { CategorySheet, type CategoryQuery } from '../components/CategorySheet';
import { addMonths, endOfMonth, monthKey, monthName, startOfMonth } from '../lib/dates';
import { spentByCategory } from '../lib/budgets';
import { updateSettings } from '../db/repo';
import { celebrate } from '../components/ui/confetti';
import { showToast } from '../components/ui/toast';

/** В начале месяца: если все лимиты прошлого месяца удержаны — конфетти */
function useBudgetCelebration() {
  const data = useData();
  useEffect(() => {
    const now = Date.now();
    const mk = monthKey(now);
    if (data.settings.celebratedMonth === mk) return;
    const prev = addMonths(startOfMonth(now), -1);
    const budgets = data.categories.filter((c) => c.kind === 'expense' && c.budget);
    const hadData = data.txs.some((t) => t.date >= startOfMonth(prev) && t.date <= endOfMonth(prev));
    void updateSettings({ celebratedMonth: mk });
    if (!budgets.length || !hadData) return;
    const spent = spentByCategory(data.txs, data.allAccounts, data.settings.rates, startOfMonth(prev), endOfMonth(prev));
    if (budgets.every((c) => (spent.get(c.id) ?? 0) <= c.budget!)) {
      setTimeout(() => {
        celebrate();
        showToast({ content: <span>🎉 Все бюджеты за {monthName(prev)} удержаны!</span>, duration: 6000 });
      }, 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function Home() {
  const data = useData();
  const [cat, setCat] = useState<CategoryQuery | null>(null);
  useBudgetCelebration();

  return (
    <div>
      <SpendableHero />

      <button
        type="button"
        onClick={() => {
          feedback('tap');
          ui.openQuick();
        }}
        className="glass mt-5 flex min-h-14 w-full items-center gap-3 rounded-[18px] px-4 text-left text-[17px] text-faint"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 text-accent">＋</span>
        кебаб 180 · +5000 зарплата
      </button>

      <AccountsCarousel />
      <TodayWeek />
      <RecurringReminders />
      <InsightCards />

      <SectionTitle
        action={
          <button className="min-h-10 px-1 text-[15px] font-medium text-accent" onClick={() => ui.openSettings('budgets')}>
            Все
          </button>
        }
      >
        Бюджеты
      </SectionTitle>
      <BudgetsNearLimit onOpen={(id) => setCat({ categoryId: id, ...thisMonth() })} />

      <SectionTitle>Операции</SectionTitle>
      <TxList txs={data.txs.slice(0, 80)} empty="Нажми «+» и введи, например, «кебаб 180»" />
      {data.txs.length > 80 && (
        <button className="mt-2 min-h-12 w-full text-accent" onClick={() => ui.setTab('stats')}>
          Остальные — в статистике
        </button>
      )}

      <CategorySheet q={cat} onClose={() => setCat(null)} />
    </div>
  );
}
