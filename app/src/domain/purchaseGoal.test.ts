import { expect, it } from 'vitest';
import { aLedger, anAccount, aStatement, aTransaction, TODAY } from '../testing/builders';
import { goalProgress } from './purchaseGoal';
import type { Account } from './types';

const aCard = (overrides: Partial<Account>) => anAccount('TC Davibank', 'card', { purchaseGoal: 3, ...overrides });
const purchasesOn = (...moments: string[]) => moments.map((moment) => aTransaction('purchase', 'TC Davibank>', 1000, moment));

it('counts from the 1st to the last day of the month', () => {
  const card = aCard({ goalPeriod: 'calendarMonth' });
  const ledger = aLedger({ transactions: purchasesOn('2026-12-31 23:00', '01 00:00', '14 08:00') });
  expect(goalProgress(card, ledger, TODAY)).toEqual({ goal: 3, purchases: 2, missing: 1, endsOn: '2027-01-31', daysLeft: 16 });
});
it('counts only accepted purchases of that card', () => {
  const ledger = aLedger({
    transactions: [
      ...purchasesOn('02 08:00'),
      aTransaction('purchase', 'TC Davibank>', 1000, '03 08:00', { status: 'rejected' }),
      aTransaction('purchase', 'TC Bancolombia>', 1000, '03 08:00'),
      aTransaction('cardPayment', 'Bancolombia>TC Davibank', 1000, '03 08:00'),
    ],
  });
  expect(goalProgress(aCard({ goalPeriod: 'calendarMonth' }), ledger, TODAY)).toMatchObject({ purchases: 1 });
});
it('counts between cutoffs, trusting the statement over the usual day', () => {
  const card = aCard({ goalPeriod: 'billingCycle', cutoffDay: 10 });
  const ledger = aLedger({ transactions: purchasesOn('05 08:00', '06 08:00', '11 08:00') });
  expect(goalProgress(card, ledger, TODAY)).toMatchObject({ purchases: 1, endsOn: '2027-02-10' });
  const withStatement = { ...ledger, statements: [aStatement({ cutoffDate: '2027-01-05' })] };
  expect(goalProgress(card, withStatement, TODAY)).toMatchObject({ purchases: 2, endsOn: '2027-02-10' });
});
it('the cutoff day still belongs to the cycle that closes', () => {
  const card = aCard({ goalPeriod: 'billingCycle', cutoffDay: 15 });
  const ledger = aLedger({ transactions: purchasesOn('2026-12-15 08:00', '2026-12-16 08:00', '15 08:00') });
  expect(goalProgress(card, ledger, TODAY)).toMatchObject({ purchases: 2, endsOn: '2027-01-15', daysLeft: 0 });
});
it('never asks for less than zero, and says nothing without a goal', () => {
  const ledger = aLedger({ transactions: purchasesOn('02 08:00', '03 08:00', '04 08:00', '05 08:00') });
  expect(goalProgress(aCard({ goalPeriod: 'calendarMonth' }), ledger, TODAY)).toMatchObject({ purchases: 4, missing: 0 });
  expect(goalProgress(aCard({ purchaseGoal: null }), ledger, TODAY)).toBeNull();
});
