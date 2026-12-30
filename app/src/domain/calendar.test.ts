import { expect, it } from 'vitest';
import { ACCOUNTS, aBalance, aLedger, anAccount, aStatement, aSubscription, aTransaction, TODAY } from '../testing/builders';
import { calendarMonth } from './calendar';

it('places spending, income, cutoffs, payments and subscriptions', () => {
  const ledger = aLedger({
    accounts: ACCOUNTS.map((account) => (account.id === 'TC Bancolombia' ? { ...account, cutoffDay: 30 } : account)),
    statements: [aStatement()],
    transactions: [aTransaction('purchase', 'Nequi>', 18000, '15 08:00'), aTransaction('income', '>Bancolombia', 3400000, '15 09:00')],
    subscriptions: [aSubscription({ name: 'Nube', key: 'NUBE', day: 31 })],
  });
  const january = calendarMonth(ledger, '2027-01', TODAY);
  const typesOn = (day: number) => january.days[day - 1]?.events.map((event) => event.type);
  expect(january).toMatchObject({ leadingBlanks: 4, spent: 18000 });
  expect([5, 15, 20, 30, 31].map(typesOn)).toEqual([['cardCutoff'], ['income'], ['cardPayment'], ['cardCutoff'], ['subscription']]);
  expect(january.days[14]?.transactions).toHaveLength(2);
  expect(january.days[19]?.events[0]?.amount).toBe(890300);
  // February has neither a 30th nor a 31st.
  expect(calendarMonth(ledger, '2027-02', TODAY).days[27]?.events.map((event) => event.type)).toEqual(['cardCutoff', 'subscription']);
});

it('shows the interest and the maturity of an investment', () => {
  const investment = anAccount('investment', 'investment', {
    maturityDate: '2027-03-31',
    expectedInterest: 90000,
    interestPayout: 'monthly',
  });
  const ledger = aLedger({ accounts: [investment], balances: [aBalance('investment', 2000000, '01 08:00')] });
  const eventsOf = (month: string) =>
    calendarMonth(ledger, month, TODAY).days.flatMap((day) => day.events.map(({ type, date, amount }) => [type, date, amount]));
  expect(eventsOf('2027-02')).toEqual([['investmentInterest', '2027-02-28', 90000]]);
  expect(eventsOf('2027-03')).toEqual([['investmentMaturity', '2027-03-31', 2090000]]);
  expect(eventsOf('2027-04')).toEqual([]);
});
