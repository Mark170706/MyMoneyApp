import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { DataProvider, useData } from './hooks/useData';
import { ensureSeed, updateSettings } from './db/repo';
import { useUI } from './lib/ui';
import { TabBar } from './components/TabBar';
import { QuickAdd } from './components/QuickAdd';
import { TxEditor } from './components/TxEditor';
import { ToastHost } from './components/ui/toast';
import { Home } from './screens/Home';
import { Stats } from './screens/Stats';
import { Debts } from './screens/Debts';
import { Settings } from './screens/Settings';
import { Onboarding } from './screens/Onboarding';
import { ReportSheet } from './screens/ReportSheet';
import { setFeedbackPrefs } from './lib/feedback';
import { fetchRates, ratesStale } from './lib/rates';

function useTheme() {
  const { settings } = useData();
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const t = settings.theme === 'system' ? (mq.matches ? 'light' : 'dark') : settings.theme;
      document.documentElement.dataset.theme = t;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', t === 'light' ? '#f2f5f4' : '#0b0f0e'));
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);
}

/** Обновить курсы при наличии сети (не чаще раза в 6 часов) */
function useRates() {
  const { settings } = useData();
  useEffect(() => {
    if (settings.manualRates || !ratesStale(settings.rates) || !navigator.onLine) return;
    const ctl = new AbortController();
    fetchRates(ctl.signal).then((r) => r && updateSettings({ rates: r }));
    return () => ctl.abort();
  }, [settings.manualRates, settings.rates]);
}

function Shell() {
  const { tab } = useUI();
  const { settings } = useData();
  useTheme();
  useRates();
  useEffect(() => setFeedbackPrefs(settings.sound, settings.haptics), [settings.sound, settings.haptics]);

  const Screen = { home: Home, stats: Stats, debts: Debts, settings: Settings }[tab];
  return (
    <div className="app-glow min-h-full">
      <main className="mx-auto min-h-full max-w-[500px] px-4 pb-[calc(env(safe-area-inset-bottom)+120px)] pt-safe">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <Screen />
          </motion.div>
        </AnimatePresence>
      </main>
      <TabBar />
      <QuickAdd />
      <TxEditor />
      <ReportSheet />
      <ToastHost />
      {!settings.onboarded && <Onboarding />}
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureSeed().then(() => setReady(true));
  }, []);
  const splash = <div className="h-full bg-bg" />;
  if (!ready) return splash;
  return (
    <DataProvider fallback={splash}>
      <Shell />
    </DataProvider>
  );
}
