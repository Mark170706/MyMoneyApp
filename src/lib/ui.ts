import { useSyncExternalStore } from 'react';
import type { TxType } from '../db/types';

export type Tab = 'home' | 'stats' | 'debts' | 'settings';

interface UIState {
  tab: Tab;
  quickOpen: boolean;
  /** id редактируемой операции или 'new:<type>' для новой */
  editor: string | null;
  /** Открыть отчёт для Claude */
  report: boolean;
  /** Подраздел настроек */
  settingsPage: string | null;
}

let state: UIState = { tab: 'home', quickOpen: false, editor: null, report: false, settingsPage: null };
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
  openReport: () => set({ report: true }),
  closeReport: () => set({ report: false }),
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
