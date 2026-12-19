import { useEffect, useState } from 'react';
import { useData } from '../hooks/useData';
import { ui, useUI } from '../lib/ui';
import { Sheet } from './ui/Sheet';
import { Button, Chip, Field, Input, MoneyInput, Segmented } from './ui/controls';
import type { Transaction, TxType } from '../db/types';
import { addTx, deleteTx, restoreTx, updateTx, rememberCategory } from '../db/repo';
import { convert, round2, CURRENCY_SYMBOL } from '../lib/money';
import { fromInputDate, toInputDate } from '../lib/dates';
import { feedback } from '../lib/feedback';
import { showToast } from './ui/toast';
import { CAT } from '../db/seed';

interface Form {
  type: TxType;
  amount: string;
  accountId: string;
  toAccountId: string;
  toAmount: string;
  categoryId: string;
  note: string;
  date: string;
}

export function TxEditor() {
  const { editor } = useUI();
  const data = useData();
  const isNew = editor?.startsWith('new:') ?? false;
  const existing = editor && !isNew ? data.txs.find((t) => t.id === editor) : undefined;
  const [f, setF] = useState<Form | null>(null);
  const [toTouched, setToTouched] = useState(false);

  useEffect(() => {
    if (!editor) return setF(null);
    const def = data.settings.defaultAccountId;
    const other = data.accounts.find((a) => a.id !== def)?.id ?? def;
    if (existing) {
      setF({
        type: existing.type,
        amount: String(existing.amount),
        accountId: existing.accountId,
        toAccountId: existing.toAccountId ?? other,
        toAmount: existing.toAmount !== undefined ? String(existing.toAmount) : '',
        categoryId: existing.categoryId ?? '',
        note: existing.note,
        date: toInputDate(existing.date),
      });
      setToTouched(true);
    } else {
      const type = (editor?.slice(4) as TxType) || 'expense';
      setF({
        type,
        amount: '',
        accountId: def,
        toAccountId: other,
        toAmount: '',
        categoryId: type === 'income' ? CAT.work : CAT.other,
        note: '',
        date: toInputDate(Date.now()),
      });
      setToTouched(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, existing?.id]);

  if (!f) return <Sheet open={false} onClose={ui.closeEditor}>{null}</Sheet>;

  const acc = data.accById.get(f.accountId);
  const toAcc = data.accById.get(f.toAccountId);
  const crossCurrency = f.type === 'transfer' && acc && toAcc && acc.currency !== toAcc.currency;
  const amountNum = parseFloat(f.amount);
  const autoTo = acc && toAcc && isFinite(amountNum) ? round2(convert(amountNum, acc.currency, toAcc.currency, data.settings.rates)) : 0;
  const cats = data.categories.filter((c) => c.kind === (f.type === 'income' ? 'income' : 'expense'));
  const valid = isFinite(amountNum) && amountNum > 0 && (f.type !== 'transfer' || f.accountId !== f.toAccountId);

  const set = (p: Partial<Form>) => setF({ ...f, ...p });
  const setType = (type: TxType) => {
    const kindCats = data.categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense'));
    set({ type, categoryId: kindCats.some((c) => c.id === f.categoryId) ? f.categoryId : kindCats[0]?.id ?? '' });
  };

  const save = async () => {
    if (!valid) return;
    const base: Partial<Transaction> = {
      type: f.type,
      amount: round2(amountNum),
      accountId: f.accountId,
      note: f.note.trim(),
      date: fromInputDate(f.date, existing?.date ?? Date.now()),
      categoryId: f.type === 'transfer' ? undefined : f.categoryId,
      toAccountId: f.type === 'transfer' ? f.toAccountId : undefined,
      toAmount: f.type === 'transfer' ? (crossCurrency && toTouched && f.toAmount ? round2(parseFloat(f.toAmount)) : autoTo) : undefined,
    };
    if (existing?.debtId) {
      // Пересчитываем сумму выплаты в валюте долга
      const debt = data.debts.find((d) => d.id === existing.debtId);
      if (debt && acc) base.debtAmount = round2(convert(base.amount!, acc.currency, debt.currency, data.settings.rates));
    }
    if (existing) {
      await updateTx(existing.id, base);
    } else {
      await addTx(base as Omit<Transaction, 'id' | 'createdAt'>);
      if (base.note && base.categoryId) await rememberCategory(base.note, base.categoryId);
    }
    feedback('success');
    ui.closeEditor();
  };

  const remove = async () => {
    if (!existing) return;
    const tx = await deleteTx(existing.id);
    feedback('delete');
    ui.closeEditor();
    if (tx) showToast({ content: <span>Операция удалена</span>, onUndo: () => void restoreTx(tx) });
  };

  return (
    <Sheet
      open={!!editor}
      onClose={ui.closeEditor}
      title={existing ? 'Операция' : 'Новая операция'}
      action={<Button variant="ghost" className="min-h-10 px-2" disabled={!valid} onClick={save}>Готово</Button>}
    >
      <div className="space-y-4 pb-2">
        {!existing?.debtId && !existing?.recurringId && (
          <Segmented
            value={f.type}
            onChange={setType}
            options={[
              { value: 'expense', label: 'Расход' },
              { value: 'income', label: 'Доход' },
              { value: 'transfer', label: 'Перевод' },
            ]}
          />
        )}

        <div className="flex items-center gap-2">
          <MoneyInput
            value={f.amount}
            onChange={(v) => set({ amount: v })}
            placeholder="0"
            autoFocus={isNew}
            className="min-h-16 text-[34px] font-bold"
          />
          <span className="text-[24px] text-muted">{acc ? CURRENCY_SYMBOL[acc.currency] : ''}</span>
        </div>

        <Field label={f.type === 'transfer' ? 'Откуда' : 'Счёт'}>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {data.accounts.map((a) => (
              <Chip key={a.id} active={f.accountId === a.id} onClick={() => set({ accountId: a.id })}>
                {a.emoji} {a.name}
              </Chip>
            ))}
          </div>
        </Field>

        {f.type === 'transfer' && (
          <Field label="Куда">
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
              {data.accounts.filter((a) => a.id !== f.accountId).map((a) => (
                <Chip key={a.id} active={f.toAccountId === a.id} onClick={() => set({ toAccountId: a.id })}>
                  {a.emoji} {a.name}
                </Chip>
              ))}
            </div>
          </Field>
        )}

        {crossCurrency && (
          <Field label={`Зачислено, ${CURRENCY_SYMBOL[toAcc!.currency]}`} hint="Посчитано по курсу, можно поправить на фактическое">
            <MoneyInput
              value={toTouched ? f.toAmount : String(autoTo || '')}
              onChange={(v) => {
                setToTouched(true);
                set({ toAmount: v });
              }}
            />
          </Field>
        )}

        {f.type !== 'transfer' && (
          <Field label="Категория">
            <div className="grid grid-cols-3 gap-2">
              {cats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    feedback('tap');
                    set({ categoryId: c.id });
                  }}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border px-1 text-center text-[12px] leading-tight transition-colors ${
                    f.categoryId === c.id ? 'border-transparent font-semibold text-accent-ink' : 'border-line bg-card'
                  }`}
                  style={f.categoryId === c.id ? { background: c.color } : undefined}
                >
                  <span className="text-[22px]">{c.emoji}</span>
                  <span className="mt-0.5 line-clamp-2">{c.name}</span>
                </button>
              ))}
            </div>
          </Field>
        )}

        <Field label="Описание">
          <Input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="кебаб у метро" />
        </Field>
        <Field label="Дата">
          <Input type="date" value={f.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        </Field>

        <Button className="w-full" disabled={!valid} onClick={save}>
          Сохранить
        </Button>
        {existing && (
          <Button variant="danger" className="w-full" onClick={remove}>
            Удалить
          </Button>
        )}
      </div>
    </Sheet>
  );
}
