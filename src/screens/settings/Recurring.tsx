import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { db, uid } from '../../db/db';
import type { Recurring } from '../../db/types';
import { Sheet } from '../../components/ui/Sheet';
import { Button, Chip, Field, Input, ListRow, MoneyInput, Toggle } from '../../components/ui/controls';
import { EmojiPicker, Group, PageHeader } from './common';
import { fmt } from '../../lib/money';
import { monthKey } from '../../lib/dates';
import { payRecurring } from '../../db/repo';
import { feedback } from '../../lib/feedback';

export function RecurringPage() {
  const data = useData();
  const [edit, setEdit] = useState<Recurring | 'new' | null>(null);
  const mk = monthKey(Date.now());
  const total = data.recurring.filter((r) => r.active).reduce((s, r) => s + r.amount, 0);
  return (
    <div>
      <PageHeader title="Регулярные" action={<Button variant="ghost" onClick={() => setEdit('new')}>Добавить</Button>} />
      <p className="mb-4 px-1 text-muted">
        Аренда, связь, подписки. За 3 дня до даты на главной появится напоминание с кнопкой «Оплачено».
        Неоплаченные платежи уже вычтены из «Можно тратить сегодня». Всего в месяц: <b className="text-fg">{fmt(total)}</b>.
      </p>
      <Group>
        {data.recurring.map((r) => {
          const acc = data.accById.get(r.accountId);
          const paid = r.lastPaid === mk;
          return (
            <ListRow
              key={r.id}
              icon={r.emoji}
              title={r.name + (r.active ? '' : ' (выкл.)')}
              subtitle={`${r.day}-го числа · ${acc?.name ?? ''}`}
              right={
                <div className="text-right">
                  <div className="tnum font-semibold">{fmt(r.amount, acc?.currency)}</div>
                  <div className={`text-[12px] ${paid ? 'text-ok' : 'text-faint'}`}>{paid ? 'оплачено ✓' : 'не оплачено'}</div>
                </div>
              }
              onClick={() => setEdit(r)}
            />
          );
        })}
        {!data.recurring.length && <div className="py-4 text-center text-muted">Пока пусто</div>}
      </Group>
      <RecurringSheet value={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function RecurringSheet({ value, onClose }: { value: Recurring | 'new' | null; onClose: () => void }) {
  const data = useData();
  const rec = value && value !== 'new' ? value : undefined;
  type F = { name: string; emoji: string; amount: string; day: string; accountId: string; categoryId: string; active: boolean };
  const [f, setF] = useState<F | null>(null);
  const key = value === 'new' ? 'new' : rec?.id;
  const [loaded, setLoaded] = useState<string>();
  if (value && loaded !== key) {
    setLoaded(key);
    setF({
      name: rec?.name ?? '',
      emoji: rec?.emoji ?? '📱',
      amount: rec ? String(rec.amount) : '',
      day: String(rec?.day ?? new Date().getDate()),
      accountId: rec?.accountId ?? data.settings.defaultAccountId,
      categoryId: rec?.categoryId ?? 'telecom',
      active: rec?.active ?? true,
    });
  }
  if (!value && loaded) setLoaded(undefined);
  const mk = monthKey(Date.now());

  const valid = f && f.name.trim() && parseFloat(f.amount) > 0 && +f.day >= 1 && +f.day <= 31;
  const save = async () => {
    if (!f || !valid) return;
    const patch = { name: f.name.trim(), emoji: f.emoji, amount: parseFloat(f.amount), day: Math.round(+f.day), accountId: f.accountId, categoryId: f.categoryId, active: f.active };
    if (rec) await db.recurring.update(rec.id, patch);
    else await db.recurring.add({ id: uid(), ...patch });
    onClose();
  };

  return (
    <Sheet open={!!value} onClose={onClose} full title={rec ? 'Платёж' : 'Новый платёж'} action={<Button variant="ghost" className="min-h-10 px-2" onClick={save}>Готово</Button>}>
      {f && (
        <div className="space-y-4 pb-2">
          <Field label="Название"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Spotify" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Сумма"><MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} placeholder="0" /></Field>
            <Field label="День месяца"><Input inputMode="numeric" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value.replace(/\D/g, '').slice(0, 2) })} /></Field>
          </div>
          <Field label="Счёт">
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
              {data.accounts.map((a) => <Chip key={a.id} active={f.accountId === a.id} onClick={() => setF({ ...f, accountId: a.id })}>{a.emoji} {a.name}</Chip>)}
            </div>
          </Field>
          <Field label="Категория">
            <div className="flex flex-wrap gap-2">
              {data.categories.filter((c) => c.kind === 'expense').map((c) => (
                <Chip key={c.id} active={f.categoryId === c.id} color={c.color} onClick={() => setF({ ...f, categoryId: c.id })}>{c.emoji} {c.name}</Chip>
              ))}
            </div>
          </Field>
          <Toggle checked={f.active} onChange={(active) => setF({ ...f, active })} label="Активен" />
          <Field label="Значок"><EmojiPicker value={f.emoji} onChange={(emoji) => setF({ ...f, emoji })} /></Field>
          <Button className="w-full" disabled={!valid} onClick={save}>Сохранить</Button>
          {rec && rec.lastPaid !== mk && (
            <Button variant="soft" className="w-full" onClick={async () => { await payRecurring(rec); feedback('success'); onClose(); }}>
              ✅ Отметить оплаченным в этом месяце
            </Button>
          )}
          {rec && (
            <Button variant="danger" className="w-full" onClick={async () => { if (confirm(`Удалить «${rec.name}»?`)) { await db.recurring.delete(rec.id); onClose(); } }}>
              Удалить
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}
