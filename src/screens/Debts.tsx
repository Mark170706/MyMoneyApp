import { AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { useData } from '../hooks/useData';
import { debtState, overallForecast, totalDebtCZK, type DebtState } from '../lib/debts';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Card, SectionTitle } from '../components/ui/Card';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Sheet } from '../components/ui/Sheet';
import { Button, Chip, Field, Input, MoneyInput, Segmented } from '../components/ui/controls';
import { TxList } from '../components/TxRow';
import { convert, fmt, fmtNum, round2, toCZK, CURRENCY_SYMBOL } from '../lib/money';
import { fmtDateFull, fromInputDate, toInputDate } from '../lib/dates';
import { db, uid } from '../db/db';
import { payDebt } from '../db/repo';
import type { Currency, Debt } from '../db/types';
import { CURRENCIES } from '../db/types';
import { celebrate } from '../components/ui/confetti';
import { feedback } from '../lib/feedback';
import { showToast } from '../components/ui/toast';

const monthYear = (t: number) => new Date(t).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

export function Debts() {
  const data = useData();
  const [pay, setPay] = useState<Debt | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [edit, setEdit] = useState<Debt | 'new' | null>(null);
  const states = data.debts.map((d) => debtState(d, data.txs));
  const open = states.filter((s) => s.left > 0);
  const closed = states.filter((s) => s.left <= 0);
  const rates = data.settings.rates;
  const total = totalDebtCZK(states, rates);
  const original = states.reduce((s, d) => s + toCZK(d.debt.total, d.debt.currency, rates), 0);
  const forecast = overallForecast(states);
  const detailState = states.find((s) => s.debt.id === detail);

  return (
    <div>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-[34px] font-bold tracking-tight">Долги</h1>
        <Button variant="ghost" onClick={() => setEdit('new')}>Добавить</Button>
      </div>

      <Card className="mt-3 bg-gradient-to-br from-over/15 to-transparent">
        <div className="text-[15px] text-muted">Осталось отдать</div>
        <div className="tnum mt-1 text-[44px] font-bold leading-none tracking-tight">
          <AnimatedNumber value={Math.round(total)} format={(v) => fmtNum(v)} /> <span className="text-[24px] text-muted">Kč</span>
        </div>
        {original > 0 && (
          <div className="mt-4">
            <ProgressBar value={1 - total / original} color="var(--accent)" height={10} />
            <div className="mt-1.5 text-[13px] text-muted">Закрыто {Math.round((1 - total / original) * 100)}% · всего было {fmt(original)}</div>
          </div>
        )}
        <div className="mt-3 text-[15px]">
          {open.length === 0
            ? '🎉 Долгов нет!'
            : forecast
              ? <>При текущем темпе закроешь всё к <b>{monthYear(forecast)}</b></>
              : <span className="text-muted">Внеси выплату по каждому долгу — появится прогноз, когда всё закроешь</span>}
        </div>
      </Card>

      <div className="mt-4 space-y-3">
        <AnimatePresence>
          {open.map((s, i) => (
            <DebtCard key={s.debt.id} s={s} delay={i * 0.05} onPay={() => setPay(s.debt)} onOpen={() => setDetail(s.debt.id)} />
          ))}
        </AnimatePresence>
      </div>

      {closed.length > 0 && (
        <>
          <SectionTitle>Закрытые 🎉</SectionTitle>
          <div className="space-y-3">
            {closed.map((s) => (
              <DebtCard key={s.debt.id} s={s} onOpen={() => setDetail(s.debt.id)} />
            ))}
          </div>
        </>
      )}

      <PaySheet debt={pay} onClose={() => setPay(null)} />
      <DebtDetail s={detailState ?? null} onClose={() => setDetail(null)} onEdit={(d) => { setDetail(null); setEdit(d); }} onPay={(d) => { setDetail(null); setPay(d); }} />
      <DebtEdit value={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function DebtCard({ s, onPay, onOpen, delay = 0 }: { s: DebtState; onPay?: () => void; onOpen: () => void; delay?: number }) {
  const cur = s.debt.currency;
  return (
    <Card delay={delay} layout exit={{ opacity: 0, scale: 0.9 }} className={s.left <= 0 ? 'opacity-70' : ''}>
      <button type="button" className="block w-full text-left" onClick={onOpen}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-[18px] font-semibold">{s.debt.name}</div>
            {s.debt.note && <div className="truncate text-[13px] text-muted">{s.debt.note}</div>}
          </div>
          <div className="shrink-0 text-right">
            <div className="tnum text-[20px] font-bold">{fmt(s.left, cur)}</div>
            <div className="tnum text-[12px] text-muted">из {fmt(s.debt.total, cur)}</div>
          </div>
        </div>
        <div className="mt-3">
          <ProgressBar value={s.pct} color="var(--accent)" height={8} />
        </div>
        <div className="mt-1.5 flex justify-between text-[13px] text-muted">
          <span>Отдано {fmt(s.paid, cur)} · {Math.round(s.pct * 100)}%</span>
          <span>{s.left <= 0 ? 'Закрыт ✓' : s.forecast ? `≈ к ${monthYear(s.forecast)}` : 'нет выплат'}</span>
        </div>
      </button>
      {onPay && (
        <Button className="mt-3 w-full" onClick={onPay}>
          Внести выплату
        </Button>
      )}
    </Card>
  );
}

function PaySheet({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const data = useData();
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(data.settings.defaultAccountId);
  const [accAmount, setAccAmount] = useState('');
  const [touched, setTouched] = useState(false);
  const [date, setDate] = useState(toInputDate(Date.now()));
  const [forId, setForId] = useState<string>();
  if (debt && forId !== debt.id) {
    setForId(debt.id);
    setAmount('');
    setAccAmount('');
    setTouched(false);
    setDate(toInputDate(Date.now()));
    const same = data.accounts.find((a) => a.currency === debt.currency);
    setAccountId(same?.id ?? data.settings.defaultAccountId);
  }
  if (!debt && forId) setForId(undefined);
  if (!debt) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const st = debtState(debt, data.txs);
  const acc = data.accById.get(accountId)!;
  const n = parseFloat(amount);
  const cross = acc.currency !== debt.currency;
  const auto = isFinite(n) ? round2(convert(n, debt.currency, acc.currency, data.settings.rates)) : 0;
  const valid = isFinite(n) && n > 0;

  const save = async () => {
    if (!valid) return;
    const pay = cross && touched && parseFloat(accAmount) > 0 ? parseFloat(accAmount) : cross ? auto : n;
    const { closed } = await payDebt(debt, { amount: pay, accountId, debtAmount: Math.min(n, st.left || n), date: fromInputDate(date) });
    onClose();
    if (closed) {
      setTimeout(celebrate, 250);
      showToast({ content: <span>🎉 Долг «{debt.name}» закрыт!</span>, duration: 6000 });
    } else {
      feedback('success');
      showToast({ content: <span>Выплата {fmt(n, debt.currency)} · осталось {fmt(Math.max(0, st.left - n), debt.currency)}</span> });
    }
  };

  return (
    <Sheet open onClose={onClose} title={`Выплата: ${debt.name}`}>
      <div className="space-y-4 pb-2">
        <div className="text-muted">Осталось {fmt(st.left, debt.currency)}. Выплата запишется расходом в категорию «Долги».</div>
        <Field label={`Сколько отдаёшь, ${CURRENCY_SYMBOL[debt.currency]}`}>
          <MoneyInput value={amount} onChange={setAmount} placeholder="0" autoFocus className="min-h-16 text-[30px] font-bold" />
        </Field>
        <div className="flex gap-2">
          {[0.1, 0.25, 1].map((k) => (
            <Chip key={k} onClick={() => setAmount(String(round2(st.left * k)))}>
              {k === 1 ? 'Всё' : `${k * 100}%`}
            </Chip>
          ))}
        </div>
        <Field label="Со счёта">
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {data.accounts.map((a) => (
              <Chip key={a.id} active={a.id === accountId} onClick={() => setAccountId(a.id)}>
                {a.emoji} {a.name}
              </Chip>
            ))}
          </div>
        </Field>
        {cross && (
          <Field label={`Списано со счёта, ${CURRENCY_SYMBOL[acc.currency]}`} hint="По текущему курсу; впиши фактическую сумму, если отличается">
            <MoneyInput value={touched ? accAmount : String(auto || '')} onChange={(v) => { setTouched(true); setAccAmount(v); }} />
          </Field>
        )}
        <Field label="Дата">
          <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <Button className="w-full" disabled={!valid} onClick={save}>Записать выплату</Button>
      </div>
    </Sheet>
  );
}

function DebtDetail({ s, onClose, onEdit, onPay }: { s: DebtState | null; onClose: () => void; onEdit: (d: Debt) => void; onPay: (d: Debt) => void }) {
  return (
    <Sheet open={!!s} onClose={onClose} full title={s?.debt.name} action={s && <Button variant="ghost" className="min-h-10 px-2" onClick={() => onEdit(s.debt)}>Изменить</Button>}>
      {s && (
        <div>
          <div className="tnum text-[34px] font-bold">{fmt(s.left, s.debt.currency)}</div>
          <div className="text-muted">осталось из {fmt(s.debt.total, s.debt.currency)} · добавлен {fmtDateFull(s.debt.createdAt)}</div>
          <div className="my-4"><ProgressBar value={s.pct} color="var(--accent)" height={10} /></div>
          {s.forecast && <div className="mb-3">📅 При текущем темпе закроешь к <b>{fmtDateFull(s.forecast)}</b></div>}
          {s.left > 0 && <Button className="mb-4 w-full" onClick={() => onPay(s.debt)}>Внести выплату</Button>}
          <SectionTitle>История выплат</SectionTitle>
          <TxList txs={s.payments} empty="Выплат пока не было" />
        </div>
      )}
    </Sheet>
  );
}

function DebtEdit({ value, onClose }: { value: Debt | 'new' | null; onClose: () => void }) {
  const debt = value && value !== 'new' ? value : undefined;
  const [f, setF] = useState<{ name: string; note: string; total: string; currency: Currency } | null>(null);
  const key = value === 'new' ? 'new' : debt?.id;
  const [loaded, setLoaded] = useState<string>();
  if (value && loaded !== key) {
    setLoaded(key);
    setF({ name: debt?.name ?? '', note: debt?.note ?? '', total: debt ? String(debt.total) : '', currency: debt?.currency ?? 'CZK' });
  }
  if (!value && loaded) setLoaded(undefined);

  const save = async () => {
    if (!f || !f.name.trim() || !(parseFloat(f.total) > 0)) return;
    const patch = { name: f.name.trim(), note: f.note.trim(), total: parseFloat(f.total), currency: f.currency };
    if (debt) await db.debts.update(debt.id, patch);
    else await db.debts.add({ id: uid(), createdAt: Date.now(), ...patch });
    onClose();
  };
  const remove = async () => {
    if (!debt || !confirm(`Удалить долг «${debt.name}»? Выплаты останутся расходами в истории.`)) return;
    await db.transaction('rw', db.debts, db.transactions, async () => {
      await db.transactions.where('debtId').equals(debt.id).modify((t) => {
        delete t.debtId;
        delete t.debtAmount;
      });
      await db.debts.delete(debt.id);
    });
    onClose();
  };

  return (
    <Sheet open={!!value} onClose={onClose} title={debt ? 'Долг' : 'Новый долг'} action={<Button variant="ghost" className="min-h-10 px-2" onClick={save}>Готово</Button>}>
      {f && (
        <div className="space-y-4 pb-2">
          <Field label="Кому / за что"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Страховка" /></Field>
          <Field label="Заметка"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="до лета" /></Field>
          <Field label="Валюта">
            <Segmented value={f.currency} onChange={(currency) => setF({ ...f, currency })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Полная сумма долга" hint="Сколько было изначально; выплаты вычитаются автоматически">
            <MoneyInput value={f.total} onChange={(v) => setF({ ...f, total: v })} placeholder="0" />
          </Field>
          <Button className="w-full" onClick={save}>Сохранить</Button>
          {debt && <Button variant="danger" className="w-full" onClick={remove}>Удалить долг</Button>}
        </div>
      )}
    </Sheet>
  );
}

