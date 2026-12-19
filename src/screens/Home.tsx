import { useData } from '../hooks/useData';
import { TxList } from '../components/TxRow';
import { SectionTitle } from '../components/ui/Card';
import { ui } from '../lib/ui';
import { feedback } from '../lib/feedback';

export function Home() {
  const data = useData();
  return (
    <div>
      <h1 className="mt-2 text-[34px] font-bold tracking-tight">Кошелёк</h1>
      <button
        type="button"
        onClick={() => {
          feedback('tap');
          ui.openQuick();
        }}
        className="glass mt-4 flex min-h-13 w-full items-center gap-3 rounded-2xl px-4 text-left text-faint"
      >
        <span className="text-accent">＋</span> кебаб 180 · +5000 зарплата
      </button>
      <SectionTitle>Операции</SectionTitle>
      <TxList txs={data.txs.slice(0, 60)} empty="Нажми «+» и введи, например, «кебаб 180»" />
    </div>
  );
}
