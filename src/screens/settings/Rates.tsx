import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { updateSettings } from '../../db/repo';
import { fetchRates } from '../../lib/rates';
import { Button, Field, MoneyInput, Toggle } from '../../components/ui/controls';
import { Group, PageHeader } from './common';
import { fmtDateFull, fmtTime } from '../../lib/dates';
import { showToast } from '../../components/ui/toast';

export function RatesPage() {
  const { settings } = useData();
  const r = settings.rates;
  const [loading, setLoading] = useState(false);
  const [vals, setVals] = useState({ UAH: String(r.UAH), USD: String(r.USD), EUR: String(r.EUR) });

  const refresh = async () => {
    setLoading(true);
    const nr = await fetchRates();
    setLoading(false);
    if (nr) {
      await updateSettings({ rates: nr, manualRates: false });
      setVals({ UAH: String(nr.UAH), USD: String(nr.USD), EUR: String(nr.EUR) });
      showToast({ content: <span>Курс обновлён</span>, duration: 2500 });
    } else {
      showToast({ content: <span>Нет связи с сервером курсов — остался прежний</span>, tone: 'warn' });
    }
  };

  const saveManual = async () => {
    const n = (s: string, d: number) => (parseFloat(s) > 0 ? parseFloat(s) : d);
    await updateSettings({
      manualRates: true,
      rates: { UAH: n(vals.UAH, r.UAH), USD: n(vals.USD, r.USD), EUR: n(vals.EUR, r.EUR), updatedAt: Date.now(), source: 'manual' },
    });
    showToast({ content: <span>Курс сохранён вручную</span>, duration: 2500 });
  };

  const src = { api: 'из интернета', manual: 'вручную', default: 'примерный (ещё не загружался)' }[r.source];
  return (
    <div>
      <PageHeader title="Валюты и курс" />
      <p className="mb-4 px-1 text-muted">
        Основная валюта — кроны. Курс {src}
        {r.updatedAt ? `, ${fmtDateFull(r.updatedAt)} в ${fmtTime(r.updatedAt)}` : ''}.
      </p>
      <Group>
        <Toggle
          checked={!settings.manualRates}
          onChange={(v) => updateSettings({ manualRates: !v })}
          label="Обновлять автоматически"
          hint="Раз в 6 часов, когда есть интернет"
        />
      </Group>
      <div className="space-y-3">
        <Field label="1 ₴ (UAH) = Kč"><MoneyInput value={vals.UAH} onChange={(v) => setVals({ ...vals, UAH: v })} /></Field>
        <Field label="1 $ (USD) = Kč"><MoneyInput value={vals.USD} onChange={(v) => setVals({ ...vals, USD: v })} /></Field>
        <Field label="1 € (EUR) = Kč"><MoneyInput value={vals.EUR} onChange={(v) => setVals({ ...vals, EUR: v })} /></Field>
        <Button className="w-full" onClick={saveManual}>Сохранить вручную</Button>
        <Button variant="soft" className="w-full" disabled={loading} onClick={refresh}>
          {loading ? 'Загружаю…' : '↻ Обновить из интернета'}
        </Button>
      </div>
    </div>
  );
}
