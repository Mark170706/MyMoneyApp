import { useState } from 'react';
import { useData } from '../../hooks/useData';
import { db, uid } from '../../db/db';
import type { Category, CategoryKind } from '../../db/types';
import { Sheet } from '../../components/ui/Sheet';
import { Button, Field, Input, ListRow, MoneyInput, Segmented } from '../../components/ui/controls';
import { ColorPicker, EmojiPicker, Group, PageHeader } from './common';
import { fmt } from '../../lib/money';

export function CategoriesPage() {
  const data = useData();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [edit, setEdit] = useState<Category | 'new' | null>(null);
  const list = data.categories.filter((c) => c.kind === kind);
  return (
    <div>
      <PageHeader title="Категории" action={<Button variant="ghost" onClick={() => setEdit('new')}>Добавить</Button>} />
      <Segmented className="mb-4" value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Расходы' }, { value: 'income', label: 'Доходы' }]} />
      <Group footer="Ключевые слова определяют категорию при быстром вводе. Исправления категории приложение запоминает само.">
        {list.map((c) => (
          <ListRow
            key={c.id}
            icon={<span className="flex h-full w-full items-center justify-center rounded-xl" style={{ background: `${c.color}33` }}>{c.emoji}</span>}
            title={c.name}
            subtitle={c.keywords.length ? c.keywords.slice(0, 6).join(', ') : 'нет ключевых слов'}
            right={c.budget ? <span className="text-[13px] text-muted">{fmt(c.budget)}/мес</span> : undefined}
            onClick={() => setEdit(c)}
          />
        ))}
      </Group>
      <LearnedRules />
      <CategorySheetEdit value={edit} kind={kind} onClose={() => setEdit(null)} />
    </div>
  );
}

function LearnedRules() {
  const data = useData();
  const rules = data.rules.filter((r) => r.key.startsWith('p:')).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 30);
  if (!rules.length) return null;
  return (
    <Group title="Выученные исправления" footer="Свайп не нужен: тапни, чтобы забыть правило.">
      {rules.map((r) => {
        const c = data.catById.get(r.categoryId);
        return (
          <ListRow
            key={r.key}
            icon={c?.emoji}
            title={`«${r.key.slice(2)}»`}
            subtitle={`→ ${c?.name ?? '?'}`}
            onClick={async () => {
              const phrase = r.key.slice(2);
              const words = phrase.split(' ').map((w) => `w:${w}`);
              await db.rules.bulkDelete([r.key, ...words]);
            }}
          />
        );
      })}
    </Group>
  );
}

function CategorySheetEdit({ value, kind, onClose }: { value: Category | 'new' | null; kind: CategoryKind; onClose: () => void }) {
  const data = useData();
  const cat = value && value !== 'new' ? value : undefined;
  const [f, setF] = useState<{ name: string; emoji: string; color: string; keywords: string; budget: string } | null>(null);
  const key = value === 'new' ? 'new' : cat?.id;
  const [loaded, setLoaded] = useState<string>();
  if (value && loaded !== key) {
    setLoaded(key);
    setF({
      name: cat?.name ?? '',
      emoji: cat?.emoji ?? '📦',
      color: cat?.color ?? '#4cc3ff',
      keywords: cat?.keywords.join(', ') ?? '',
      budget: cat?.budget ? String(cat.budget) : '',
    });
  }
  if (!value && loaded) setLoaded(undefined);
  const k = cat?.kind ?? kind;

  const save = async () => {
    if (!f || !f.name.trim()) return;
    const patch = {
      name: f.name.trim(),
      emoji: f.emoji,
      color: f.color,
      keywords: f.keywords.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      budget: k === 'expense' && parseFloat(f.budget) > 0 ? parseFloat(f.budget) : undefined,
    };
    if (cat) await db.categories.update(cat.id, patch);
    else await db.categories.add({ id: uid(), kind: k, order: data.allCategories.length, ...patch });
    onClose();
  };

  const archive = async () => {
    if (!cat) return;
    if (['other', 'inc-other', 'debts'].includes(cat.id)) return alert('Эту категорию нельзя удалить — она нужна приложению');
    if (!confirm(`Скрыть категорию «${cat.name}»? Старые операции сохранятся.`)) return;
    await db.categories.update(cat.id, { archived: true });
    onClose();
  };

  return (
    <Sheet open={!!value} onClose={onClose} full title={cat ? 'Категория' : 'Новая категория'} action={<Button variant="ghost" className="min-h-10 px-2" onClick={save}>Готово</Button>}>
      {f && (
        <div className="space-y-4 pb-2">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-[28px]" style={{ background: `${f.color}33` }}>
              {f.emoji}
            </div>
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Название" />
          </div>
          <Field label="Ключевые слова" hint="Через запятую. Можно и фразы: «bolt food»">
            <textarea
              value={f.keywords}
              onChange={(e) => setF({ ...f, keywords: e.target.value })}
              rows={3}
              className="w-full rounded-2xl border border-line bg-card px-4 py-3 outline-none focus:border-accent"
            />
          </Field>
          {k === 'expense' && (
            <Field label="Месячный лимит, Kč" hint="Пусто — без лимита">
              <MoneyInput value={f.budget} onChange={(v) => setF({ ...f, budget: v })} placeholder="без лимита" />
            </Field>
          )}
          <Field label="Цвет">
            <ColorPicker value={f.color} onChange={(c) => setF({ ...f, color: c })} />
          </Field>
          <Field label="Значок">
            <EmojiPicker value={f.emoji} onChange={(e) => setF({ ...f, emoji: e })} />
          </Field>
          <Button className="w-full" onClick={save}>Сохранить</Button>
          {cat && <Button variant="danger" className="w-full" onClick={archive}>Скрыть категорию</Button>}
        </div>
      )}
    </Sheet>
  );
}
