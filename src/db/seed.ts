import type { Account, Category, Debt, Recurring, Settings } from './types';

export const ACC_CARD = 'acc-card';
export const ACC_CASH = 'acc-cash';
export const ACC_UAH = 'acc-uah';

export const CAT = {
  rent: 'rent',
  groceries: 'groceries',
  fastfood: 'fastfood',
  transport: 'transport',
  telecom: 'telecom',
  health: 'health',
  fun: 'fun',
  debts: 'debts',
  fines: 'fines',
  other: 'other',
  work: 'inc-work',
  family: 'inc-family',
  incOther: 'inc-other',
} as const;

export const seedAccounts = (): Account[] => [
  {
    id: ACC_CARD, name: 'Карта', emoji: '💳', currency: 'CZK', initialBalance: 0,
    aliases: ['карта', 'карт', 'картой', 'card', 'kartou', 'karta'], inSpendable: true, order: 0,
  },
  {
    id: ACC_CASH, name: 'Наличные', emoji: '💵', currency: 'CZK', initialBalance: 0,
    aliases: ['нал', 'наличные', 'наличка', 'наличкой', 'налом', 'кэш', 'кеш', 'cash', 'hotovost'],
    inSpendable: true, order: 1,
  },
  {
    id: ACC_UAH, name: 'Карта UAH', emoji: '🇺🇦', currency: 'UAH', initialBalance: 0,
    aliases: ['гривневая', 'укркарта', 'моно', 'mono', 'приват'], inSpendable: true, order: 2,
  },
];

export const seedCategories = (): Category[] => {
  const e = (
    id: string, name: string, emoji: string, color: string, keywords: string[], order: number,
  ): Category => ({ id, name, emoji, color, keywords, order, kind: 'expense' });
  const i = (
    id: string, name: string, emoji: string, color: string, keywords: string[], order: number,
  ): Category => ({ id, name, emoji, color, keywords, order, kind: 'income' });
  return [
    e(CAT.rent, 'Аренда', '🏠', '#338ced', ['аренда', 'квартира', 'najem', 'nájem', 'rent', 'коммуналка', 'коммунальные', 'svj', 'электричество', 'газ'], 0),
    e(CAT.groceries, 'Еда дома', '🛒', '#00a888', ['lidl', 'лидл', 'albert', 'альберт', 'billa', 'билла', 'kaufland', 'кауфланд', 'tesco', 'теско', 'penny', 'пенни', 'globus', 'глобус', 'продукты', 'супермаркет', 'магазин', 'rohlik', 'rohlík', 'kosik', 'košík', 'хлеб', 'молоко', 'овощи', 'фрукты', 'potraviny'], 1),
    e(CAT.fastfood, 'Фастфуд/доставка', '🍔', '#e76624', ['кебаб', 'kebab', 'макдак', 'макдональдс', 'mcdonald', 'mcdonalds', 'мак', 'kfc', 'кфс', 'бургер', 'burger', 'burgerking', 'wolt', 'вольт', 'bolt food', 'болт фуд', 'foodora', 'фудора', 'пицца', 'pizza', 'шаурма', 'шаверма', 'döner', 'doner', 'дёнер', 'суши', 'sushi', 'кафе', 'ресторан', 'кофе', 'coffee', 'starbucks', 'обед', 'бистро', 'fastfood', 'фастфуд', 'доставка', 'subway', 'вок'], 2),
    e(CAT.transport, 'Транспорт', '🚇', '#d28e05', ['bolt', 'болт', 'uber', 'убер', 'liftago', 'такси', 'метро', 'трамвай', 'автобус', 'проездной', 'litacka', 'lítačka', 'dpp', 'транспорт', 'поезд', 'regiojet', 'flixbus', 'бензин', 'заправка', 'jizdenka', 'jízdenka', 'билет'], 3),
    e(CAT.telecom, 'Связь/подписки', '📱', '#9887ef', ['связь', 'телефон', 'vodafone', 'водафон', 't-mobile', 'tmobile', 'o2', 'интернет', 'spotify', 'спотифай', 'netflix', 'нетфликс', 'youtube', 'ютуб', 'icloud', 'apple', 'подписка', 'chatgpt', 'claude', 'клод', 'симка'], 4),
    e(CAT.health, 'Здоровье/спорт', '💪', '#e24d8b', ['аптека', 'lekarna', 'lékárna', 'dm', 'врач', 'доктор', 'спорт', 'зал', 'gym', 'фитнес', 'fitness', 'бассейн', 'витамины', 'стоматолог', 'лекарства', 'протеин'], 5),
    e(CAT.fun, 'Игры/развлечения', '🎮', '#0aac23', ['steam', 'стим', 'игра', 'игры', 'игру', 'кино', 'кинотеатр', 'playstation', 'ps', 'psn', 'xbox', 'nintendo', 'бар', 'пиво', 'клуб', 'концерт', 'боулинг', 'кальян', 'развлечения'], 6),
    e(CAT.debts, 'Долги', '🧾', '#eb6263', ['долг', 'долга', 'вернул'], 7),
    e(CAT.fines, 'Штрафы', '🚨', '#a8423f', ['штраф', 'pokuta', 'пени'], 8),
    e(CAT.other, 'Прочее', '📦', '#9aa5a1', [], 9),
    i(CAT.work, 'Работа', '💼', '#00a888', ['зарплата', 'зп', 'работа', 'аванс', 'vyplata', 'výplata', 'премия', 'salary', 'подработка', 'смена'], 0),
    i(CAT.family, 'Помощь близких', '❤️', '#e24d8b', ['мама', 'маме', 'мамы', 'папа', 'бабушка', 'дедушка', 'брат', 'сестра', 'родители', 'помощь', 'подарок'], 1),
    i(CAT.incOther, 'Прочее', '✨', '#9aa5a1', ['кэшбэк', 'кешбек', 'cashback', 'возврат', 'продал'], 2),
  ];
};

export const seedDebts = (now = Date.now()): Debt[] => [
  { id: 'debt-ex', name: 'Бывшая девушка', note: 'Личный долг', total: 1200, currency: 'USD', createdAt: now },
  { id: 'debt-insurance', name: 'Страховка', note: 'Примерная сумма', total: 2000, currency: 'USD', createdAt: now + 1 },
  { id: 'debt-fines', name: 'Штрафы', note: 'Примерная сумма', total: 5000, currency: 'CZK', createdAt: now + 2 },
];

export const seedRecurring = (): Recurring[] => [
  { id: 'rec-rent', name: 'Аренда', emoji: '🏠', amount: 12000, accountId: ACC_CARD, categoryId: CAT.rent, day: 1, active: true },
  { id: 'rec-phone', name: 'Связь', emoji: '📱', amount: 300, accountId: ACC_CARD, categoryId: CAT.telecom, day: 15, active: true },
];

/** Приблизительные курсы на случай, если сеть недоступна при первом запуске */
export const defaultSettings = (): Settings => ({
  id: 'main',
  onboarded: false,
  theme: 'system',
  sound: true,
  haptics: true,
  rates: { UAH: 0.55, USD: 21, EUR: 24.3, updatedAt: 0, source: 'default' },
  manualRates: false,
  notifications: false,
  defaultAccountId: ACC_CARD,
  dismissed: {},
});
