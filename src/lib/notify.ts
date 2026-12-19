import type { Recurring } from '../db/types';
import { diffDays, monthKey, toInputDate } from './dates';

/**
 * Системные уведомления в PWA на iPhone работают только для приложения,
 * добавленного на экран «Домой», и только с iOS 16.4. Без сервера пушей
 * уведомление можно показать лишь когда приложение открыто или только что открыто,
 * поэтому основной канал — карточки на главной, а уведомление — дополнение.
 */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type NotifyStatus = 'granted' | 'denied' | 'default' | 'unsupported' | 'need-install';

export function notifyStatus(): NotifyStatus {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return isIOS() && !isStandalone() ? 'need-install' : 'unsupported';
  }
  return Notification.permission as NotifyStatus;
}

export async function requestNotify(): Promise<NotifyStatus> {
  if (!('Notification' in window)) return notifyStatus();
  try {
    return (await Notification.requestPermission()) as NotifyStatus;
  } catch {
    return notifyStatus();
  }
}

async function show(title: string, body: string, tag: string) {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title, { body, tag, icon: 'pwa-192.png', badge: 'pwa-192.png' });
  else new Notification(title, { body, tag });
}

/** При открытии приложения напомнить о платежах на сегодня/завтра (не чаще раза в день на платёж) */
export async function notifyDuePayments(recurring: Recurring[], dueDate: (r: Recurring) => number, now = Date.now()) {
  if (notifyStatus() !== 'granted') return;
  const today = toInputDate(now);
  for (const r of recurring) {
    if (!r.active || r.lastPaid === monthKey(now)) continue;
    const days = diffDays(now, dueDate(r));
    if (days > 1) continue;
    const key = `notified:${r.id}`;
    if (localStorage.getItem(key) === today) continue;
    localStorage.setItem(key, today);
    const when = days < 0 ? 'просрочен' : days === 0 ? 'сегодня' : 'завтра';
    await show(`${r.emoji} ${r.name} — ${when}`, `${r.amount} · отметь «Оплачено» в Кошельке`, key);
  }
}

export async function testNotification() {
  await show('Кошелёк Марка', 'Уведомления работают 👌', 'test');
}
