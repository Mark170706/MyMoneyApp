import { motion } from 'framer-motion';
import { ui, useUI, type Tab } from '../lib/ui';
import { feedback } from '../lib/feedback';

const TABS: { id: Tab; label: string; icon: (a: boolean) => React.ReactNode }[] = [
  {
    id: 'home', label: 'Главная',
    icon: (a) => <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill={a ? 'currentColor' : 'none'} />,
  },
  {
    id: 'stats', label: 'Статистика',
    icon: (a) => <><rect x="4" y="12" width="4" height="8" rx="1.2" fill={a ? 'currentColor' : 'none'} /><rect x="10" y="7" width="4" height="13" rx="1.2" fill={a ? 'currentColor' : 'none'} /><rect x="16" y="3" width="4" height="17" rx="1.2" fill={a ? 'currentColor' : 'none'} /></>,
  },
  {
    id: 'debts', label: 'Долги',
    icon: (a) => <><rect x="3" y="5" width="18" height="14" rx="3" fill={a ? 'currentColor' : 'none'} /><path d="M3 10h18" stroke={a ? 'var(--bg)' : 'currentColor'} /></>,
  },
  {
    id: 'settings', label: 'Настройки',
    icon: (a) => <><circle cx="12" cy="12" r="3.2" fill={a ? 'currentColor' : 'none'} /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>,
  },
];

function TabButton({ t, active }: { t: (typeof TABS)[number]; active: boolean }) {
  return (
    <button
      type="button"
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 ${active ? 'text-accent' : 'text-muted'}`}
      onClick={() => {
        feedback('tap');
        ui.setTab(t.id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <svg width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {t.icon(active)}
      </svg>
      <span className="text-[11px] font-medium">{t.label}</span>
    </button>
  );
}

export function TabBar() {
  const { tab } = useUI();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[500px] px-3 pb-[max(env(safe-area-inset-bottom),8px)]">
      <div className="glass-strong relative flex items-center rounded-[26px] px-1">
        <TabButton t={TABS[0]} active={tab === 'home'} />
        <TabButton t={TABS[1]} active={tab === 'stats'} />
        <div className="w-[76px] shrink-0" />
        <TabButton t={TABS[2]} active={tab === 'debts'} />
        <TabButton t={TABS[3]} active={tab === 'settings'} />
        <motion.button
          type="button"
          aria-label="Добавить операцию"
          className="absolute -top-6 left-1/2 flex h-[66px] w-[66px] -translate-x-1/2 items-center justify-center rounded-full bg-accent text-accent-ink shadow-[0_10px_30px_-6px_var(--accent)]"
          whileTap={{ scale: 0.86 }}
          whileHover={{ scale: 1.04 }}
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 14 }}
          onClick={() => {
            feedback('tap');
            ui.openQuick();
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </motion.button>
      </div>
    </nav>
  );
}
