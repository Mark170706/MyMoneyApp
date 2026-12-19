import { useRef, useState } from 'react';
import { useData } from '../../hooks/useData';
import { Button, Input } from '../../components/ui/controls';
import { Group, PageHeader } from './common';
import { buildCSV, downloadBackup, parseBackup, restoreBackup, saveFile } from '../../lib/exportData';
import { resetAll } from '../../db/repo';
import { ui } from '../../lib/ui';
import { showToast } from '../../components/ui/toast';
import { fmtDateFull, toInputDate } from '../../lib/dates';
import { Sheet } from '../../components/ui/Sheet';
import { feedback } from '../../lib/feedback';

export function DataPage() {
  const data = useData();
  const file = useRef<HTMLInputElement>(null);
  const [reset, setReset] = useState(false);
  const [word, setWord] = useState('');

  const onImport = async (f: File) => {
    try {
      const b = parseBackup(await f.text());
      const when = b.exportedAt ? fmtDateFull(b.exportedAt) : 'неизвестно когда';
      if (!confirm(`Заменить все текущие данные бэкапом от ${when}? (${b.transactions.length} операций)`)) return;
      await restoreBackup(b);
      feedback('success');
      showToast({ content: <span>✅ Данные восстановлены</span> });
    } catch (e) {
      showToast({ content: <span>{(e as Error).message}</span>, tone: 'over' });
    }
  };

  return (
    <div>
      <PageHeader title="Данные" />
      <p className="mb-4 px-1 text-muted">
        Всё хранится только в этом браузере на телефоне. Если удалить приложение с экрана «Домой» или очистить данные Safari — история пропадёт.
        Делай бэкап раз в неделю и храни его в Файлах/iCloud.
      </p>

      <Group title="Анализ">
        <div className="space-y-2 py-3">
          <Button className="w-full" onClick={() => ui.openReport()}>✨ Отчёт для Claude</Button>
          <Button
            variant="soft"
            className="w-full"
            onClick={() => saveFile(`koshelek-vse-${toInputDate(Date.now())}.csv`, buildCSV(data.txs, data.accById, data.catById), 'text/csv')}
          >
            ⬇️ Все операции в CSV
          </Button>
        </div>
      </Group>

      <Group
        title="Бэкап"
        footer={data.settings.lastBackupAt ? `Последний бэкап: ${fmtDateFull(data.settings.lastBackupAt)}` : 'Бэкапа ещё не было'}
      >
        <div className="space-y-2 py-3">
          <Button className="w-full" onClick={async () => { if (await downloadBackup()) showToast({ content: <span>💾 Бэкап сохранён</span> }); }}>
            💾 Сохранить JSON-бэкап
          </Button>
          <Button variant="soft" className="w-full" onClick={() => file.current?.click()}>
            📥 Восстановить из JSON
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = '';
            }}
          />
        </div>
      </Group>

      <Group title="Опасная зона">
        <div className="py-3">
          <Button variant="danger" className="w-full" onClick={() => { setWord(''); setReset(true); }}>
            Сбросить все данные
          </Button>
        </div>
      </Group>

      <Sheet open={reset} onClose={() => setReset(false)} title="Сбросить всё?">
        <div className="space-y-3 pb-2">
          <p className="text-muted">
            Удалятся все операции, счета, долги, правила и настройки. Это нельзя отменить. Сначала сохрани бэкап.
          </p>
          <Button variant="soft" className="w-full" onClick={() => void downloadBackup()}>💾 Сначала бэкап</Button>
          <p className="text-[14px]">Напиши <b>СБРОС</b>, чтобы подтвердить:</p>
          <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder="СБРОС" autoCapitalize="characters" />
          <Button
            variant="danger"
            className="w-full"
            disabled={word.trim().toUpperCase() !== 'СБРОС'}
            onClick={async () => {
              await resetAll();
              setReset(false);
              ui.setTab('home');
            }}
          >
            Удалить всё навсегда
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
