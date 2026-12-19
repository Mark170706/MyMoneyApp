import { useSyncExternalStore } from 'react';
import type { TxType } from '../db/types';
import type { Period } from './dates';

export type Tab = 'home' | 'stats' | 'debts' | 'settings';

interface UIState {
  tab: Tab;
  quickOpen: boolean;
  /** id редактируемой операции или 'new:<type>' для новой */
  editor: string | null;
  /** Отчёт для Claude: период или null */
  report: Period | null;
  /** Подраздел настроек */
  settingsPage: string | null;
  /** Отчёт открыт с периодом по умолчанию */
  reportDefault: boolean;
}

let state: UIState = { tab: 'home', quickOpen: false, editor: null, report: null, settingsPage: null, reportDefault: false };
const subs = new Set<() => void>();
const set = (p: Partial<UIState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};

/** Фокус поля быстрого ввода нужно вызвать синхронно в обработчике тапа — иначе iOS не покажет клавиатуру */
let focusQuick: (() => void) | null = null;
export const registerQuickFocus = (f: (() => void) | null) => {
  focusQuick = f;
};

export const ui = {
  setTab: (tab: Tab) => set({ tab, settingsPage: tab === 'settings' ? state.settingsPage : null }),
  openQuick: () => {
    focusQuick?.();
    set({ quickOpen: true });
  },
  closeQuick: () => set({ quickOpen: false }),
  editTx: (id: string) => set({ editor: id, quickOpen: false }),
  newTx: (type: TxType) => set({ editor: `new:${type}`, quickOpen: false }),
  closeEditor: () => set({ editor: null }),
  /** Без периода — текущий месяц */
  openReport: (p?: Period) => set({ report: p ?? null, reportDefault: !p }),
  closeReport: () => set({ report: null, reportDefault: false }),
  openSettings: (page: string | null) => set({ tab: 'settings', settingsPage: page }),
};

export const useUI = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
  );
