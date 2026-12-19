import { describe, expect, it } from 'vitest';
import { parseQuickInput, resolveAccount } from './parser';
import { seedAccounts, ACC_CARD, ACC_CASH, ACC_UAH } from '../db/seed';

const accounts = seedAccounts();
const p = (s: string) => parseQuickInput(s, accounts);

describe('parseQuickInput', () => {
  it('простая трата', () => {
    expect(p('кебаб 180')).toEqual({ type: 'expense', amount: 180, currency: undefined, accountId: undefined, note: 'кебаб' });
  });

  it('сумма в начале', () => {
    expect(p('180 кебаб')).toMatchObject({ amount: 180, note: 'кебаб', type: 'expense' });
  });

  it('счёт «карта»', () => {
    expect(p('аренда 12000 карта')).toMatchObject({ amount: 12000, accountId: ACC_CARD, note: 'аренда' });
  });

  it('счёт «нал»', () => {
    expect(p('шаурма 150 нал')).toMatchObject({ amount: 150, accountId: ACC_CASH, note: 'шаурма' });
  });

  it('доход с плюсом', () => {
    expect(p('+5000 зарплата')).toMatchObject({ type: 'income', amount: 5000, note: 'зарплата' });
  });

  it('доход в гривнах', () => {
    expect(p('+2000 грн мама')).toMatchObject({ type: 'income', amount: 2000, currency: 'UAH', note: 'мама' });
  });

  it('валюта слитно с числом', () => {
    expect(p('подарок 500грн')).toMatchObject({ amount: 500, currency: 'UAH', note: 'подарок' });
    expect(p('steam 300kč')).toMatchObject({ amount: 300, currency: 'CZK', note: 'steam' });
    expect(p('$20 icloud')).toMatchObject({ amount: 20, currency: 'USD', note: 'icloud' });
  });

  it('uah латиницей и регистр', () => {
    expect(p('+1000 UAH Мама')).toMatchObject({ type: 'income', currency: 'UAH', note: 'Мама' });
  });

  it('дробные суммы с запятой и точкой', () => {
    expect(p('кофе 89,90').amount).toBe(89.9);
    expect(p('кофе 89.5').amount).toBe(89.5);
  });

  it('разделитель разрядов и «к»', () => {
    expect(p('аренда 12 000').amount).toBe(12000);
    expect(p('аренда 12к').amount).toBe(12000);
    expect(p('ноутбук 1.5k').amount).toBe(1500);
  });

  it('многословное описание', () => {
    expect(p('bolt food 320 карта')).toMatchObject({ amount: 320, note: 'bolt food', accountId: ACC_CARD });
  });

  it('второе число остаётся в описании', () => {
    expect(p('7 eleven 99')).toMatchObject({ amount: 7, note: 'eleven 99' });
  });

  it('без суммы', () => {
    expect(p('кебаб').amount).toBeNull();
    expect(p('').amount).toBeNull();
    expect(p('кебаб 0').amount).toBeNull();
  });

  it('снятие наличных — перевод', () => {
    expect(p('снял 2000')).toMatchObject({ type: 'transfer', amount: 2000, accountId: ACC_CARD, toAccountId: ACC_CASH });
  });

  it('минус в начале — всё равно расход', () => {
    expect(p('-250 такси')).toMatchObject({ type: 'expense', amount: 250, note: 'такси' });
  });
});

describe('resolveAccount', () => {
  it('по умолчанию — карта', () => {
    expect(resolveAccount(p('кебаб 180'), accounts, ACC_CARD)).toEqual({ accountId: ACC_CARD, currency: 'CZK' });
  });
  it('гривны без счёта — на гривневый счёт', () => {
    expect(resolveAccount(p('+2000 грн мама'), accounts, ACC_CARD)).toEqual({ accountId: ACC_UAH, currency: 'UAH' });
  });
  it('явный счёт главнее валюты', () => {
    expect(resolveAccount(p('+2000 грн мама нал'), accounts, ACC_CARD)).toEqual({ accountId: ACC_CASH, currency: 'UAH' });
  });
});
