import { useData } from '../hooks/useData';
import { ui, useUI } from '../lib/ui';
import { ListRow, Segmented, Toggle } from '../components/ui/controls';
import { Group } from './settings/common';
import { updateSettings } from '../db/repo';
import { AccountsPage } from './settings/Accounts';
import { CategoriesPage } from './settings/Categories';
import { BudgetsPage } from './settings/Budgets';
import { RatesPage } from './settings/Rates';
import { RecurringPage } from './settings/Recurring';
import { DataPage } from './settings/DataPage';
import { SecurityPage } from './settings/Security';
import { fmt } from '../lib/money';
import { fmtDate } from '../lib/dates';
import type { ThemeMode } from '../db/types';

const PAGES: Record<string, () => React.ReactElement> = {
  accounts: AccountsPage,
  categories: CategoriesPage,
  budgets: BudgetsPage,
  rates: RatesPage,
  recurring: RecurringPage,
  data: DataPage,
  security: SecurityPage,
};

export function Settings() {
  const { settingsPage } = useUI();
  const data = useData();
  const Page = settingsPage ? PAGES[settingsPage] : null;
  if (Page) return <Page />;
  const s = data.settings;
  const budgets = data.categories.filter((c) => c.budget).length;
  const rec = data.recurring.filter((r) => r.active);

  return (
    <div>
      <h1 className="mb-4 mt-2 text-[34px] font-bold tracking-tight">Настройки</h1>

      <Group title="Деньги">
        <ListRow icon="💳" title="Счета" subtitle={`${data.accounts.length} · переводы между счетами`} onClick={() => ui.openSettings('accounts')} />
        <ListRow icon="🏷️" title="Категории и ключевые слова" subtitle={`${data.categories.length} категорий`} onClick={() => ui.openSettings('categories')} />
        <ListRow icon="🎯" title="Бюджеты" subtitle={budgets ? `${budgets} лимитов` : 'не заданы'} onClick={() => ui.openSettings('budgets')} />
        <ListRow
          icon="🔁"
          title="Регулярные платежи"
          subtitle={rec.length ? `${rec.length} · ${fmt(rec.reduce((a, r) => a + r.amount, 0))}/мес` : 'нет'}
          onClick={() => ui.openSettings('recurring')}
        />
        <ListRow
          icon="💱"
          title="Валюты и курс"
          subtitle={`1 ₴ = ${s.rates.UAH.toFixed(3)} Kč · 1 $ = ${s.rates.USD.toFixed(2)} Kč`}
          onClick={() => ui.openSettings('rates')}
        />
      </Group>

      <Group title="Оформление">
        <div className="py-3">
          <Segmented<ThemeMode>
            value={s.theme}
            onChange={(theme) => updateSettings({ theme })}
            options={[
              { value: 'system', label: 'Система' },
              { value: 'dark', label: 'Тёмная' },
              { value: 'light', label: 'Светлая' },
            ]}
          />
        </div>
        <Toggle checked={s.sound} onChange={(sound) => updateSettings({ sound })} label="Звуки" />
        <Toggle checked={s.haptics} onChange={(haptics) => updateSettings({ haptics })} label="Вибро-отклик" hint="На iPhone работает с iOS 18" />
      </Group>

      <Group title="Данные и безопасность">
        <ListRow
          icon="📤"
          title="Экспорт, бэкап, импорт"
          subtitle={s.lastBackupAt ? `Бэкап ${fmtDate(s.lastBackupAt)}` : 'Бэкапа ещё не было'}
          onClick={() => ui.openSettings('data')}
        />
        <ListRow icon="✨" title="Отчёт для Claude" subtitle="Markdown для анализа трат" onClick={() => ui.openReport()} />
        <ListRow icon="🔒" title="PIN-код и уведомления" subtitle={s.pinHash ? 'PIN включён' : 'PIN выключен'} onClick={() => ui.openSettings('security')} />
      </Group>

      <p className="pb-4 text-center text-[13px] text-faint">Кошелёк Марка · данные хранятся только на этом устройстве</p>
    </div>
  );
}
