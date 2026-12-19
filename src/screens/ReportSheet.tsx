import { useMemo, useState } from 'react';
import { useData } from '../hooks/useData';
import { ui, useUI } from '../lib/ui';
import { Sheet } from '../components/ui/Sheet';
import { Button, Segmented } from '../components/ui/controls';
import { buildReport } from '../lib/report';
import { endOfMonth, endOfWeek, previousPeriod, startOfMonth, startOfWeek, fmtDate, addMonths, periodKind, type Period } from '../lib/dates';
import { feedback } from '../lib/feedback';
import { showToast } from '../components/ui/toast';
import { saveFile } from '../lib/exportData';

type Preset = 'week' | 'month' | 'prevMonth' | 'given';

export function ReportSheet() {
  const { report, reportDefault } = useUI();
  const open = !!report || reportDefault;
  return <Sheet open={open} onClose={ui.closeReport} full title="Отчёт для Claude">{open && <ReportBody given={report} />}</Sheet>;
}

function ReportBody({ given }: { given: Period | null }) {
  const data = useData();
  const [preset, setPreset] = useState<Preset>(given ? 'given' : 'month');
  const now = Date.now();
  const { period, kind } = useMemo((): { period: Period; kind: 'week' | 'month' | 'custom' } => {
    if (preset === 'given' && given) return { period: given, kind: periodKind(given) };
    if (preset === 'week') return { period: { from: startOfWeek(now), to: endOfWeek(now) }, kind: 'week' };
    if (preset === 'prevMonth') {
      const m = addMonths(startOfMonth(now), -1);
      return { period: { from: startOfMonth(m), to: endOfMonth(m) }, kind: 'month' };
    }
    return { period: { from: startOfMonth(now), to: endOfMonth(now) }, kind: 'month' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, given]);

  const text = useMemo(
    () =>
      buildReport(
        { txs: data.txs, accounts: data.allAccounts, categories: data.allCategories, debts: data.debts, rates: data.settings.rates, balances: data.balances },
        period,
        previousPeriod(period, kind),
      ),
    [data, period, kind],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      feedback('success');
      showToast({ content: <span>📋 Скопировано — вставь в чат с Claude</span>, duration: 3000 });
    } catch {
      showToast({ content: <span>Не удалось скопировать — выдели текст вручную</span>, tone: 'warn' });
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Мои финансы', text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    await saveFile(`otchet-${fmtDate(period.from)}.md`, text, 'text/markdown');
  };

  const options: { value: Preset; label: string }[] = [
    { value: 'week', label: 'Неделя' },
    { value: 'month', label: 'Месяц' },
    { value: 'prevMonth', label: 'Прошлый' },
  ];
  if (given) options.unshift({ value: 'given', label: 'Выбранный' });

  return (
    <div className="space-y-3 pb-2">
      <Segmented value={preset} onChange={setPreset} options={options} />
      <div className="text-[14px] text-muted">
        {fmtDate(period.from)} — {fmtDate(period.to)}. Отправь в приложение Claude через «Поделиться» или скопируй и вставь.
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={copy}>📋 Скопировать</Button>
        <Button variant="soft" onClick={share}>📤 Поделиться</Button>
      </div>
      <pre className="max-h-[52dvh] select-text overflow-auto whitespace-pre-wrap rounded-2xl border border-line bg-card p-3 font-mono text-[12px] leading-relaxed text-muted">
        {text}
      </pre>
    </div>
  );
}
