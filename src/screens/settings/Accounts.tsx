import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { db, uid } from '../../db/db';
import { updateSettings } from '../../db/repo';
import type { Account, Currency } from '../../db/types';
import { CURRENCIES } from '../../db/types';
import { Sheet } from '../../components/ui/Sheet';
import { Button, Field, Input, ListRow, MoneyInput, Segmented, Toggle } from '../../components/ui/controls';
import { fmt, round2 } from '../../lib/money';
import { ui } from '../../lib/ui';
import { EmojiPicker, Group, PageHeader } from './common';

export function AccountsPage() {
  const data = useData();
  const [edit, setEdit] = useState<Account | 'new' | null>(null);
  return (
    <div>
      <PageHeader title="Счета" action={<Button variant="ghost" onClick={() => setEdit('new')}>Добавить</Button>} />
      <Group footer="Тапни счёт, чтобы поправить баланс, слова для быстрого ввода или убрать его из «Можно тратить сегодня».">
        {data.accounts.map((a) => (
          <ListRow
            key={a.id}
            icon={a.emoji}
            title={a.name + (data.settings.defaultAccountId === a.id ? ' · основной' : '')}
            subtitle={`${a.currency}${a.inSpendable ? '' : ' · вне бюджета'} · «${a.aliases.slice(0, 3).join('», «')}»`}
            right={<span className="tnum font-semibold">{fmt(data.balances.get(a.id) ?? 0, a.currency)}</span>}
            onClick={() => setEdit(a)}
          />
        ))}
      </Group>
      <Button variant="soft" className="w-full" onClick={() => ui.newTx('transfer')}>
        🔁 Перевод между счетами
      </Button>
      <AccountSheet value={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function AccountSheet({ value, onClose }: { value: Account | 'new' | null; onClose: () => void }) {
  const data = useData();
  const isNew = value === 'new';
  const acc = value && value !== 'new' ? value : undefined;
  const current = acc ? data.balances.get(acc.id) ?? 0 : 0;
  const [f, setF] = useState<{ name: string; emoji: string; currency: Currency; balance: string; aliases: string; inSpendable: boolean } | null>(null);
  const key = isNew ? 'new' : acc?.id;
  const [loadedFor, setLoadedFor] = useState<string | undefined>();
  if (value && loadedFor !== key) {
    setLoadedFor(key);
    setF({
      name: acc?.name ?? '',
      emoji: acc?.emoji ?? '💰',
      currency: acc?.currency ?? 'CZK',
      balance: acc ? String(round2(current)) : '',
      aliases: acc?.aliases.join(', ') ?? '',
      inSpendable: acc?.inSpendable ?? true,
    });
  }
  if (!value && loadedFor) setLoadedFor(undefined);

  const save = async () => {
    if (!f || !f.name.trim()) return;
    const aliases = f.aliases.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const bal = parseFloat(f.balance) || 0;
    if (acc) {
      // Меняем стартовый остаток так, чтобы текущий баланс стал равен введённому
      await db.accounts.update(acc.id, {
        name: f.name.trim(), emoji: f.emoji, currency: f.currency, aliases, inSpendable: f.inSpendable,
        initialBalance: round2(acc.initialBalance + (bal - current)),
      });
    } else {
      await db.accounts.add({
        id: uid(), name: f.name.trim(), emoji: f.emoji, currency: f.currency, aliases, inSpendable: f.inSpendable,
        initialBalance: bal, order: data.allAccounts.length,
      });
    }
    onClose();
  };

  const archive = async () => {
    if (!acc) return;
    if (data.accounts.length <= 1) return alert('Нужен хотя бы один счёт');
    if (!confirm(`Скрыть счёт «${acc.name}»? Операции останутся в истории.`)) return;
    await db.accounts.update(acc.id, { archived: true });
    if (data.settings.defaultAccountId === acc.id) {
      await updateSettings({ defaultAccountId: data.accounts.find((a) => a.id !== acc.id)!.id });
    }
    onClose();
  };

  return (
    <Sheet open={!!value} onClose={onClose} title={isNew ? 'Новый счёт' : 'Счёт'} action={<Button variant="ghost" className="min-h-10 px-2" onClick={save}>Готово</Button>}>
      {f && (
        <div className="space-y-4 pb-2">
          <Field label="Название">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Revolut" />
          </Field>
          <Field label="Валюта">
            <Segmented value={f.currency} onChange={(c) => setF({ ...f, currency: c })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label={isNew ? 'Текущий остаток' : 'Текущий баланс'} hint={acc ? 'Если не сходится с банком — впиши фактический, история не изменится' : undefined}>
            <MoneyInput value={f.balance} onChange={(v) => setF({ ...f, balance: v })} placeholder="0" />
          </Field>
          <Field label="Слова для быстрого ввода" hint="Через запятую: «кебаб 180 рево» запишет на этот счёт">
            <Input value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} placeholder="рево, revolut" />
          </Field>
          <Toggle checked={f.inSpendable} onChange={(v) => setF({ ...f, inSpendable: v })} label="Учитывать в «Можно тратить»" hint="Выключи для копилки или накоплений" />
          {acc && (
            <Toggle
              checked={data.settings.defaultAccountId === acc.id}
              onChange={(v) => v && updateSettings({ defaultAccountId: acc.id })}
              label="Основной счёт"
              hint="Куда пишутся траты, если счёт не указан"
            />
          )}
          <Field label="Значок">
            <EmojiPicker value={f.emoji} onChange={(e) => setF({ ...f, emoji: e })} />
          </Field>
          <Button className="w-full" onClick={save}>Сохранить</Button>
          {acc && <Button variant="danger" className="w-full" onClick={archive}>Скрыть счёт</Button>}
        </div>
      )}
    </Sheet>
  );
}
