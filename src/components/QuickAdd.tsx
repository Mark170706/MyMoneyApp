import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../hooks/useData';
import { buildDraft, type Draft } from '../lib/quick';
import { registerQuickFocus, ui, useUI } from '../lib/ui';
import { addTx, deleteTx, rememberCategory } from '../db/repo';
import { fmt, toCZK } from '../lib/money';
import { feedback } from '../lib/feedback';
import { showToast } from './ui/toast';
import { Chip } from './ui/controls';
import { budgetWarning, spentByCategory } from '../lib/budgets';
import { endOfMonth, startOfMonth } from '../lib/dates';
import type { Data } from '../hooks/useData';

/** Подсказки: частые описания с последней суммой */
function useSuggestions(data: Data) {
  return useMemo(() => {
    const m = new Map<string, { text: string; n: number }>();
    for (const t of data.txs.slice(0, 300)) {
      if (t.type === 'transfer' || !t.note || t.recurringId || t.debtId) continue;
      const key = t.note.toLowerCase();
      const e = m.get(key);
      if (e) e.n++;
      else m.set(key, { text: `${t.type === 'income' ? '+' : ''}${t.note} ${Math.round(t.amount)}`, n: 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.text);
  }, [data.txs]);
}

export function DraftLine({ draft, data }: { draft: Draft; data: Data }) {
  const acc = data.accById.get(draft.accountId);
  if (draft.type === 'transfer') {
    const to = data.accById.get(draft.toAccountId!);
    return (
      <span>
        🔁 Перевод · <b className="tnum">{fmt(draft.amount, acc?.currency)}</b> · {acc?.name} → {to?.name}
      </span>
    );
  }
  const cat = data.catById.get(draft.categoryId!);
  return (
    <span>
      {cat?.emoji} {cat?.name} ·{' '}
      <b className={`tnum ${draft.type === 'income' ? 'text-income' : ''}`}>
        {draft.type === 'income' ? '+' : ''}
        {fmt(draft.amount, acc?.currency)}
      </b>{' '}
      · {acc?.name}
    </span>
  );
}

export function QuickAdd() {
  const data = useData();
  const { quickOpen } = useUI();
  const [text, setText] = useState('');
  const [catOverride, setCatOverride] = useState<string>();
  const [accOverride, setAccOverride] = useState<string>();
  const [shake, setShake] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestions = useSuggestions(data);

  useEffect(() => {
    registerQuickFocus(() => inputRef.current?.focus());
    return () => registerQuickFocus(null);
  }, []);

  const ctx = {
    accounts: data.accounts,
    categories: data.categories,
    rules: data.rules,
    rates: data.settings.rates,
    defaultAccountId: data.settings.defaultAccountId,
  };
  const draft = buildDraft(text, ctx, { categoryId: catOverride, accountId: accOverride });
  const kind = text.trim().startsWith('+') || draft?.type === 'income' ? 'income' : 'expense';
  const catList = data.categories.filter((c) => c.kind === kind);

  // Тап по чипу не должен уводить фокус из поля — иначе на iPhone закроется клавиатура
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  const close = () => {
    inputRef.current?.blur();
    ui.closeQuick();
    setText('');
    setCatOverride(undefined);
    setAccOverride(undefined);
  };

  const submit = async () => {
    if (!draft) {
      feedback('warn');
      setShake((s) => s + 1);
      return;
    }
    const d = draft;
    close();
    const { categorySource, original: _o, ...rest } = d;
    // Траты категории в этом месяце до новой операции — для предупреждения
    const cat = d.categoryId ? data.catById.get(d.categoryId) : undefined;
    const before = d.type === 'expense' && d.categoryId
      ? spentByCategory(data.txs, data.allAccounts, data.settings.rates, startOfMonth(Date.now()), endOfMonth(Date.now())).get(d.categoryId) ?? 0
      : 0;
    const tx = await addTx({ ...rest, date: Date.now() });
    if (categorySource === 'manual' && d.categoryId && d.note) await rememberCategory(d.note.replace(/\s*\(.*\)$/, ''), d.categoryId);

    const acc = data.accById.get(d.accountId);
    const amountCZK = toCZK(d.amount, acc?.currency ?? 'CZK', data.settings.rates);
    const warn = d.type === 'expense' && cat ? budgetWarning(cat, before, amountCZK) : null;
    feedback(warn ? 'warn' : 'success');
    showToast({
      duration: warn ? 7000 : 5000,
      tone: warn?.level,
      onTap: () => ui.editTx(tx.id),
      onUndo: () => {
        void deleteTx(tx.id);
        feedback('delete');
      },
      content: (
        <div>
          <div className="truncate text-[16px] font-medium">
            <DraftLine draft={d} data={data} />
          </div>
          <div className="truncate text-[13px] text-muted">{d.note ? `«${d.note}» · ` : ''}нажми, чтобы поправить</div>
          {warn && <div className={`mt-1 text-[13px] font-medium ${warn.level === 'over' ? 'text-over' : 'text-warn'}`}>⚠️ {warn.text}</div>}
        </div>
      ),
    });
  };

  return (
    <>
      <AnimatePresence>
        {quickOpen && (
          <motion.div
            className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
        )}
      </AnimatePresence>
      {/* Панель всегда в DOM: фокус на input должен происходить синхронно по тапу */}
      <motion.div
        className="fixed inset-x-0 top-0 z-50 mx-auto max-w-[500px] px-3 pt-safe"
        initial={false}
        animate={quickOpen ? { y: 0, opacity: 1 } : { y: -40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
        style={{ pointerEvents: quickOpen ? 'auto' : 'none' }}
        aria-hidden={!quickOpen}
      >
        <motion.div
          key={shake}
          animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : undefined}
          transition={{ duration: 0.35 }}
          className="glass-strong rounded-[24px] p-3"
        >
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setCatOverride(undefined);
              }}
              placeholder="кебаб 180 · +5000 зарплата"
              enterKeyHint="done"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              tabIndex={quickOpen ? 0 : -1}
              className="min-h-13 min-w-0 flex-1 rounded-2xl bg-card px-4 text-[18px] outline-none placeholder:text-faint"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.9 }}
              className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-[24px] font-bold transition-colors ${draft ? 'bg-accent text-accent-ink' : 'bg-card text-faint'}`}
              aria-label="Сохранить"
            >
              ✓
            </motion.button>
          </form>

          <div className="mt-2 min-h-7 px-1 text-[16px]">
            {draft ? (
              <motion.div key={draft.type + draft.categoryId + draft.accountId} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                <DraftLine draft={draft} data={data} />
                {draft.original && <span className="text-[13px] text-muted"> (по курсу из {fmt(draft.original.amount, draft.original.currency)})</span>}
              </motion.div>
            ) : (
              <span className="text-[14px] text-muted">Число = сумма, «+» = доход, «грн» = гривны, «нал»/«карта» = счёт, «снял 2000» = перевод</span>
            )}
          </div>

          {draft && draft.type !== 'transfer' && (
            <div onMouseDown={keepFocus} className="no-scrollbar -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1">
              {catList.map((c) => (
                <Chip key={c.id} active={draft.categoryId === c.id} color={c.color} onClick={() => { setCatOverride(c.id); inputRef.current?.focus(); }}>
                  {c.emoji} {c.name}
                </Chip>
              ))}
            </div>
          )}
          {draft && draft.type !== 'transfer' && (
            <div onMouseDown={keepFocus} className="no-scrollbar -mx-3 mt-1 flex gap-2 overflow-x-auto px-3 pb-1">
              {data.accounts.map((a) => (
                <Chip key={a.id} active={draft.accountId === a.id} onClick={() => { setAccOverride(a.id); inputRef.current?.focus(); }}>
                  {a.emoji} {a.name}
                </Chip>
              ))}
            </div>
          )}

          {!text && (
            <div onMouseDown={keepFocus} className="no-scrollbar -mx-3 mt-1 flex gap-2 overflow-x-auto px-3 pb-1">
              {suggestions.map((s) => (
                <Chip
                  key={s}
                  onClick={() => {
                    setText(s);
                    inputRef.current?.focus();
                  }}
                >
                  {s}
                </Chip>
              ))}
              <Chip onClick={() => ui.newTx('expense')}>✏️ Подробно</Chip>
              <Chip onClick={() => ui.newTx('transfer')}>🔁 Перевод</Chip>
            </div>
          )}
        </motion.div>
      </motion.div>
    </>
  );
}
