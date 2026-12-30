import { describe, expect, it } from 'vitest';
import { aBalance, aLedger, anAccount, aRate, aTransaction, TODAY } from '../testing/builders';
import { accountBalance } from './balances';
import { overviewOf } from './overview';
import { averageCost, convert, paidRate, rateOn, toPesos, weekTrend } from './rates';
import { summarizeMonth } from './spending';

const EUROS = anAccount('euros', 'bank', { currency: 'EUR' });
const GLOBAL = anAccount('Global66');
const rates = [aRate('EUR', 4400, '2027-01-14'), aRate('EUR', 4000, '2027-01-10'), aRate('USD', 3700, '2027-01-12')];
const anExchange = (amount: number, receivedAmount: number, moment: string) =>
  aTransaction('ownTransfer', 'Global66>euros', amount, moment, { receivedAmount });

describe('the rate of a day', () => {
  it('is the last known one, or the first when there was none yet', () => {
    const valueOn = (date: string) => rateOn({ rates }, 'EUR', date)?.pesos;
    expect([valueOn('2027-01-10 09:00'), valueOn('2027-01-13'), valueOn('2027-01-20'), valueOn('2026-12-01')]).toEqual([
      4000, 4000, 4400, 4000,
    ]);
    expect(rateOn({ rates }, 'GBP', TODAY)).toBeNull();
  });
  it('converts through pesos, or not at all', () => {
    expect(convert({ rates }, { amount: 37, currency: 'USD' }, 'EUR', '2027-01-12')).toBe(34.23);
    expect(toPesos({ rates }, { amount: 10, currency: 'GBP' }, TODAY)).toBeNull();
    expect(toPesos({ rates: [] }, { amount: 10, currency: 'COP' }, TODAY)).toBe(10);
  });
});

describe('an exchange between own accounts', () => {
  const ledger = aLedger({
    rates,
    accounts: [GLOBAL, EUROS],
    balances: [aBalance('Global66', 5000000, '09 08:00'), aBalance('euros', 100, '09 08:00')],
    transactions: [anExchange(2100000, 500, '10 09:00'), anExchange(900000, 200.5, '14 09:00')],
  });
  it('moves each account in its own currency, without being an expense or an income', () => {
    expect(accountBalance(GLOBAL, ledger)?.amount).toBe(2000000);
    expect(accountBalance(EUROS, ledger)).toMatchObject({ amount: 800.5, estimated: false, unconverted: 0 });
    expect(summarizeMonth(ledger, '2027-01')).toMatchObject({ spent: 0, income: 0 });
    expect(overviewOf(ledger, TODAY)).toMatchObject({
      available: 2000000,
      otherCurrencies: [{ currency: 'EUR', amount: 800.5, pesos: 3522200 }],
    });
  });
  it('tells what each unit cost', () => {
    expect(averageCost(EUROS, ledger)).toBe(4282.66);
    expect(averageCost(GLOBAL, ledger)).toBeNull();
    const pesos = { amount: 2100000, currency: 'COP' };
    const euros = { amount: 500, currency: 'EUR' };
    expect([paidRate(pesos, euros), paidRate(euros, pesos)]).toEqual([
      { currency: 'EUR', pesos: 4200 },
      { currency: 'EUR', pesos: 4200 },
    ]);
    expect([paidRate(euros, { amount: 1, currency: 'USD' }), paidRate(pesos, { ...euros, amount: 0 })]).toEqual([null, null]);
  });
});

it('an old purchase keeps the rate of its day', () => {
  const purchase = aTransaction('purchase', 'euros>', 10, '10 09:00', { currency: 'EUR' });
  const spentWith = (extra: typeof rates) =>
    summarizeMonth(aLedger({ rates: [...rates, ...extra], transactions: [purchase] }), '2027-01').spent;
  expect([spentWith([]), spentWith([aRate('EUR', 5000, '2027-01-15')])]).toEqual([40000, 40000]);
});

it('shows the last seven days, with gaps', () => {
  const trend = weekTrend({ rates }, 'EUR', TODAY)!;
  expect(trend.days.map((day) => day.pesos)).toEqual([null, 4000, null, null, null, 4400, null]);
  expect(trend).toMatchObject({ lowest: 4000, highest: 4400, change: 400, current: { date: '2027-01-14' } });
  expect(weekTrend({ rates }, 'EUR', '2027-03-01')).toMatchObject({ lowest: 4400, highest: 4400, change: 0 });
  expect(weekTrend({ rates }, 'GBP', TODAY)).toBeNull();
});
