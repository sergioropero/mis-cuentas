import { expect, it } from 'vitest';
import { aBalance, aLedger, anAccount, aRate, aStatement, aTransaction, BANCOLOMBIA, NEQUI, TODAY } from '../testing/builders';
import { overviewOf } from './overview';

it('matches the figures of the approved design', () => {
  const amounts: [string, number][] = [
    ['Bancolombia', 2480000],
    ['Nequi', 365400],
    ['Lulo', 1200000],
    ['Global66', 540000],
    ['Efectivo', 180000],
    ['TC Bancolombia', 318600],
  ];
  const ledger = aLedger({
    statements: [aStatement()],
    balances: amounts.map(([accountId, amount]) => aBalance(accountId, amount, '14 23:00')),
    transactions: [aTransaction('purchase', 'TC Davibank>', 346600, '12 08:00')],
  });
  expect(overviewOf(ledger, TODAY)).toMatchObject({ available: 3209900, inAccounts: 4765400, debt: 1555500, accountsWithoutBalance: [] });
});
it('lists active accounts without a balance', () => {
  const { accountsWithoutBalance } = overviewOf(aLedger({ balances: [aBalance('Nequi', 1000, '01 08:00')] }), TODAY);
  expect(accountsWithoutBalance.map((account) => account.id)).toEqual([
    'Bancolombia',
    'Lulo',
    'Global66',
    'Efectivo',
    'TC Bancolombia',
    'TC Davibank',
  ]);
});
it('keeps other currencies apart', () => {
  const dollars = anAccount('dollars', 'bank', { currency: 'USD' });
  const ledger = aLedger({
    accounts: [NEQUI, dollars],
    balances: [aBalance('Nequi', 1000, '01 08:00'), aBalance('dollars', 50, '01 08:00')],
    rates: [aRate('USD', 4000, '2027-01-14')],
  });
  expect(overviewOf(ledger, TODAY)).toMatchObject({ available: 1000, otherCurrencies: [{ currency: 'USD', amount: 50, pesos: 200000 }] });
});
it('does not count invested money as available', () => {
  const ledger = aLedger({
    accounts: [BANCOLOMBIA, anAccount('investment', 'investment')],
    balances: [aBalance('Bancolombia', 3000000, '01 08:00'), aBalance('investment', 0, '01 08:00')],
    transactions: [aTransaction('ownTransfer', 'Bancolombia>investment', 2000000, '02 08:00')],
  });
  expect(overviewOf(ledger, TODAY)).toMatchObject({ available: 1000000, invested: 2000000, accountsWithoutBalance: [] });
});
