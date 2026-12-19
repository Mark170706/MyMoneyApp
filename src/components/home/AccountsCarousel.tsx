import { motion } from 'framer-motion';
import { useData } from '../../hooks/useData';
import { fmt, toCZK } from '../../lib/money';
import { ui } from '../../lib/ui';

/** Свайп-карточки счетов: сначала «Всего», затем каждый счёт */
export function AccountsCarousel() {
  const data = useData();
  const total = data.accounts.reduce((s, a) => s + toCZK(data.balances.get(a.id) ?? 0, a.currency, data.settings.rates), 0);
  const cards = [
    { id: 'total', emoji: '💰', name: 'Всего', value: fmt(total), sub: 'по курсу в кронах', grad: 'from-[#3ddc97]/35 to-[#1a6b4c]/10' },
    ...data.accounts.map((a, i) => {
      const bal = data.balances.get(a.id) ?? 0;
      return {
        id: a.id,
        emoji: a.emoji,
        name: a.name,
        value: fmt(bal, a.currency),
        sub: a.currency !== 'CZK' ? `≈ ${fmt(toCZK(bal, a.currency, data.settings.rates))}` : a.inSpendable ? 'в бюджете' : 'вне бюджета',
        grad: ['from-[#4cc3ff]/30 to-[#4cc3ff]/5', 'from-[#ffd24c]/28 to-[#ffd24c]/5', 'from-[#b48cff]/30 to-[#b48cff]/5'][i % 3],
      };
    }),
  ];
  return (
    <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
      {cards.map((c, i) => (
        <motion.button
          type="button"
          key={c.id}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.05 * i, type: 'spring', stiffness: 300, damping: 28 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => ui.openSettings('accounts')}
          className={`glass relative min-h-[112px] w-[46%] min-w-[160px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-gradient-to-br p-4 text-left ${c.grad}`}
        >
          <div className="text-[22px]">{c.emoji}</div>
          <div className="mt-1 text-[14px] text-muted">{c.name}</div>
          <div className={`tnum truncate text-[22px] font-bold ${c.value.startsWith('−') ? 'text-over' : ''}`}>{c.value}</div>
          <div className="truncate text-[12px] text-faint">{c.sub}</div>
        </motion.button>
      ))}
    </div>
  );
}
