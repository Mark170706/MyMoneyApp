export const DAY = 86_400_000;

export const startOfDay = (t: number | Date) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
export const endOfDay = (t: number | Date) => startOfDay(t) + DAY - 1;

export const startOfMonth = (t: number | Date) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};
export const endOfMonth = (t: number | Date) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - 1;
};
export const daysInMonth = (t: number | Date) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
};

/** Неделя с понедельника */
export const startOfWeek = (t: number | Date) => {
  const d = new Date(startOfDay(t));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d.getTime();
};
export const endOfWeek = (t: number | Date) => {
  const d = new Date(startOfWeek(t));
  d.setDate(d.getDate() + 7);
  return d.getTime() - 1;
};

export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
export const addMonths = (t: number, n: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28)).getTime();
};

export const monthKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const isSameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b);

/** Число дней между датами по календарю (b - a) */
export const diffDays = (a: number, b: number) =>
  Math.round((startOfDay(b) - startOfDay(a)) / DAY);

export interface Period {
  from: number;
  to: number;
}

/** Предыдущий период той же длины (для месяца — прошлый календарный месяц) */
export function previousPeriod(p: Period, kind: 'month' | 'week' | 'custom'): Period {
  if (kind === 'month') {
    const from = addMonths(startOfMonth(p.from), -1);
    return { from: startOfMonth(from), to: endOfMonth(from) };
  }
  const len = startOfDay(p.to) - startOfDay(p.from) + DAY;
  return { from: p.from - len, to: p.from - 1 };
}

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export const monthName = (t: number) => MONTHS[new Date(t).getMonth()];
export const fmtDate = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
};
export const fmtDateFull = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const weekday = (t: number) => WEEKDAYS[new Date(t).getDay()];

/** «Сегодня», «Вчера», «12 марта» */
export function dayLabel(t: number, now = Date.now()) {
  const d = diffDays(t, now);
  if (d === 0) return 'Сегодня';
  if (d === 1) return 'Вчера';
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return sameYear ? `${fmtDate(t)}, ${weekday(t)}` : fmtDateFull(t);
}

/** Склонение: plural(5, 'день', 'дня', 'дней') */
export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

/** yyyy-mm-dd для input[type=date] */
export const toInputDate = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromInputDate = (s: string, keepTimeOf?: number) => {
  const [y, m, d] = s.split('-').map(Number);
  const base = keepTimeOf ? new Date(keepTimeOf) : new Date();
  return new Date(y, m - 1, d, base.getHours(), base.getMinutes()).getTime();
};

/** Определить вид периода: целый месяц, неделя пн–вс или произвольный */
export function periodKind(p: Period): 'month' | 'week' | 'custom' {
  if (p.from === startOfMonth(p.from) && p.to === endOfMonth(p.from)) return 'month';
  if (p.from === startOfWeek(p.from) && p.to === endOfWeek(p.from)) return 'week';
  return 'custom';
}
