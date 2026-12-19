import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { updateSettings } from '../../db/repo';
import { Button, Toggle } from '../../components/ui/controls';
import { Group, PageHeader } from './common';
import { Sheet } from '../../components/ui/Sheet';
import { PinPad } from '../PinLock';
import { hashPin } from '../../lib/pin';
import { showToast } from '../../components/ui/toast';
import { notifyStatus, requestNotify, testNotification, type NotifyStatus } from '../../lib/notify';
import { feedback } from '../../lib/feedback';

const STATUS_TEXT: Record<NotifyStatus, string> = {
  granted: 'Разрешены. Напомню о платежах на сегодня и завтра, когда откроешь приложение.',
  denied: 'Запрещены в настройках iPhone: Настройки → Уведомления → Кошелёк. Напоминания всё равно будут карточками на главной.',
  default: 'Ещё не запрошены.',
  unsupported: 'Этот браузер не поддерживает уведомления. Напоминания показываются карточками на главной.',
  'need-install': 'На iPhone уведомления работают только после «Поделиться → На экран «Домой»» и с iOS 16.4. Пока напоминания — карточками на главной.',
};

export function SecurityPage() {
  const { settings } = useData();
  const [setPin, setSetPin] = useState(false);
  const [first, setFirst] = useState<string | null>(null);
  const [err, setErr] = useState(0);
  const [status, setStatus] = useState<NotifyStatus>(notifyStatus());

  return (
    <div>
      <PageHeader title="PIN и уведомления" />
      <Group title="PIN-код" footer="PIN спрашивается при запуске и при возврате в приложение через минуту. Face ID для веб-приложений недоступен.">
        <div className="space-y-2 py-3">
          {settings.pinHash ? (
            <>
              <Button variant="soft" className="w-full" onClick={() => { setFirst(null); setSetPin(true); }}>Сменить PIN</Button>
              <Button variant="danger" className="w-full" onClick={async () => { await updateSettings({ pinHash: undefined }); showToast({ content: <span>PIN выключен</span> }); }}>
                Выключить PIN
              </Button>
            </>
          ) : (
            <Button className="w-full" onClick={() => { setFirst(null); setSetPin(true); }}>Включить PIN</Button>
          )}
        </div>
      </Group>

      <Group title="Уведомления" footer={STATUS_TEXT[status]}>
        <Toggle
          checked={settings.notifications && status === 'granted'}
          label="Напоминать о платежах"
          hint="Плюс карточки на главной — они работают всегда"
          onChange={async (v) => {
            if (!v) return updateSettings({ notifications: false });
            const s = status === 'granted' ? status : await requestNotify();
            setStatus(s);
            await updateSettings({ notifications: s === 'granted' });
          }}
        />
        {status === 'granted' && (
          <div className="py-3">
            <Button variant="soft" className="w-full" onClick={() => void testNotification()}>Проверить уведомление</Button>
          </div>
        )}
      </Group>

      <Sheet open={setPin} onClose={() => setSetPin(false)}>
        <div className="py-4">
          <PinPad
            key={first ?? 'first'}
            title={first ? 'Повтори PIN' : 'Новый PIN'}
            subtitle="4 цифры"
            error={err}
            onDone={async (p) => {
              if (!first) return setFirst(p);
              if (p !== first) {
                feedback('warn');
                setErr((e) => e + 1);
                setFirst(null);
                return;
              }
              await updateSettings({ pinHash: await hashPin(p) });
              feedback('success');
              setSetPin(false);
              showToast({ content: <span>🔒 PIN включён</span> });
            }}
          />
        </div>
      </Sheet>
    </div>
  );
}
