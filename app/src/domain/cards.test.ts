import { expect, it } from 'vitest';
import { aBalance, aLedger, aRate, aStatement, aTransaction, CARD, OTHER_CARD, TODAY } from '../testing/builders';
import { cardStatus } from './cards';
import { summarizeMonth } from './spending';
import type { Transaction } from './types';

const purchase = (amount: number, moment: string, overrides: Partial<Transaction> = {}) =>
  aTransaction('purchase', 'TC Davibank>', amount, moment, overrides);
const payment = (amount: number) => aTransaction('cardPayment', 'Bancolombia>TC Davibank', amount, '15 08:00');

it('owes the statement plus the purchases after the cutoff', () => {
  const ledger = aLedger({ statements: [aStatement()], transactions: [purchase(99999, '05 23:00'), purchase(346600, '14 08:00')] });
  expect(cardStatus(CARD, ledger, TODAY)).toMatchObject({
    debt: 1236900,
    amountDue: 890300,
    newPurchases: 346600,
    status: 'pending',
    daysLeft: 5,
  });
});
it('detects the payment and does not count it as spending', () => {
  const ledger = aLedger({ statements: [aStatement()], transactions: [purchase(20000, '14 08:00'), payment(890300)] });
  expect(cardStatus(CARD, ledger, TODAY)).toMatchObject({ debt: 20000, amountDue: 0, status: 'paid' });
  expect(summarizeMonth(ledger, '2027-01').spent).toBe(20000);
});
it.each([
  [300300, { amountDue: 590000, debt: 590000, status: 'pending' }],
  [900300, { amountDue: 0, debt: -10000, status: 'paid' }],
])('handles a payment of %d', (amount, expected) =>
  expect(cardStatus(CARD, aLedger({ statements: [aStatement()], transactions: [payment(amount)] }), TODAY)).toMatchObject(expected),
);
it('is overdue after the due date', () =>
  expect(cardStatus(CARD, aLedger({ statements: [aStatement()] }), '2027-01-21 00:10').status).toBe('overdue'));
it('drops the statement when it is marked as paid by hand', () =>
  expect(
    cardStatus(CARD, aLedger({ statements: [aStatement({ paid: true })], transactions: [purchase(5000, '14 08:00')] }), TODAY),
  ).toMatchObject({ debt: 5000, status: 'paid' }));
it('uses the debt written by hand when the statement has no total', () => {
  const ledger = aLedger({
    statements: [aStatement({ accountId: OTHER_CARD.id, total: null, cutoffDate: '', dueDate: '' })],
    balances: [aBalance(OTHER_CARD.id, 300000, '10 08:00')],
    transactions: [
      aTransaction('purchase', 'TC Bancolombia>', 18600, '14 08:00'),
      aTransaction('cardPayment', 'Bancolombia>TC Bancolombia', 100000, '15 08:00'),
    ],
  });
  expect(cardStatus(OTHER_CARD, ledger, TODAY)).toMatchObject({ debt: 218600, status: 'missingData' });
});
it('prefers a newer statement over an older written debt', () =>
  expect(cardStatus(CARD, aLedger({ statements: [aStatement()], balances: [aBalance(CARD.id, 1, '02 08:00')] }), TODAY).debt).toBe(890300));
it('has no debt to show without a starting point', () =>
  expect(cardStatus(CARD, aLedger(), TODAY)).toMatchObject({ debt: null, status: 'noStatement' }));
it('estimates dollars with the rate, or reports them when it is missing', () => {
  const ledger = aLedger({ statements: [aStatement()], transactions: [purchase(20, '14 08:00', { currency: 'USD' })] });
  expect(cardStatus(CARD, ledger, TODAY)).toMatchObject({ debt: 890300, unconverted: 1 });
  expect(summarizeMonth(ledger, '2027-01')).toMatchObject({ spent: 0, unconverted: 1 });
  ledger.rates = [aRate('USD', 4000, '2027-01-14')];
  expect(cardStatus(CARD, ledger, TODAY)).toMatchObject({ debt: 970300, estimated: true, unconverted: 0 });
  expect(summarizeMonth(ledger, '2027-01')).toMatchObject({ spent: 80000, estimated: true });
});
