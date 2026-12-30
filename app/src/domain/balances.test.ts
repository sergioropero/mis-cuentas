import { describe, expect, it } from 'vitest';
import { aBalance, aLedger, aLoan, aTransaction, BANCOLOMBIA, CASH, NEQUI, TODAY } from '../testing/builders';
import { accountBalance, balanceAdjustments } from './balances';
import { totalOwedToMe } from './loans';
import { overviewOf } from './overview';
import { summarizeMonth } from './spending';

describe('accountBalance', () => {
  it('adds and subtracts what moved after the last written balance', () => {
    const ledger = aLedger({
      balances: [aBalance('Nequi', 100000, '01 08:00'), aBalance('Nequi', 200000, '12 08:00')],
      transactions: [
        aTransaction('purchase', 'Nequi>', 99999, '10 08:00'),
        aTransaction('ownTransfer', 'Bancolombia>Nequi', 50000, '13 08:00'),
        aTransaction('purchase', 'Nequi>', 18000, '15 08:00'),
        aTransaction('purchase', 'Nequi>', 5000, '15 09:00', { status: 'rejected' }),
      ],
    });
    expect(accountBalance(NEQUI, ledger)).toMatchObject({ amount: 232000, adjustedOn: '2027-01-12 08:00' });
  });

  it('is unknown until a balance is written', () =>
    expect(accountBalance(NEQUI, aLedger({ transactions: [aTransaction('income', '>Nequi', 5000, '10 08:00')] }))).toBeNull());

  it('considers a transaction of the same minute already included', () => {
    const ledger = aLedger({
      balances: [aBalance('Nequi', 1000, '12 08:00')],
      transactions: [aTransaction('purchase', 'Nequi>', 300, '12 08:00'), aTransaction('purchase', 'Nequi>', 200, '12 08:01')],
    });
    expect(accountBalance(NEQUI, ledger)?.amount).toBe(800);
  });

  it('keeps the total when money moves between own accounts', () => {
    const ledger = aLedger({
      balances: [aBalance('Bancolombia', 500000, '01 08:00'), aBalance('Nequi', 0, '01 08:00'), aBalance('Efectivo', 0, '01 08:00')],
      transactions: [
        aTransaction('ownTransfer', 'Bancolombia>Nequi', 200000, '02 08:00'),
        aTransaction('withdrawal', 'Bancolombia>Efectivo', 100000, '03 08:00'),
      ],
    });
    expect(overviewOf(ledger, TODAY).inAccounts).toBe(500000);
    expect(summarizeMonth(ledger, '2027-01').spent).toBe(0);
    expect(accountBalance(CASH, ledger)?.amount).toBe(100000);
  });

  it('does not accumulate decimal errors', () => {
    const ledger = aLedger({
      balances: [aBalance('Nequi', 0, '01 08:00')],
      transactions: [aTransaction('income', '>Nequi', 0.1, '02 08:00'), aTransaction('income', '>Nequi', 0.2, '03 08:00')],
    });
    expect(accountBalance(NEQUI, ledger)?.amount).toBe(0.3);
  });

  it('receives only the bills of an incomplete cash exchange', () => {
    const exchange = aTransaction('cashExchange', 'Bancolombia>Efectivo', 100000, '10 08:00');
    const ledger = aLedger({
      balances: [aBalance('Bancolombia', 300000, '01 08:00'), aBalance('Efectivo', 0, '01 08:00')],
      transactions: [exchange],
      loans: [aLoan({ amount: 40000, reason: 'cashExchange', transactionId: exchange.id })],
    });
    expect([accountBalance(BANCOLOMBIA, ledger)?.amount, accountBalance(CASH, ledger)?.amount, totalOwedToMe(ledger)]).toEqual([
      200000, 60000, 40000,
    ]);
    expect(summarizeMonth(ledger, '2027-01').spent).toBe(0);
    ledger.transactions.push(aTransaction('loanRepayment', '>Efectivo', 40000, '12 08:00', { loanId: 'loan' }));
    expect([accountBalance(CASH, ledger)?.amount, totalOwedToMe(ledger)]).toEqual([100000, 0]);
  });
});

it('balanceAdjustments explains the gap between two written balances', () => {
  const ledger = aLedger({ balances: [aBalance('Nequi', 100, '01 08:00'), aBalance('Nequi', 40, '15 08:00')] });
  expect(balanceAdjustments(NEQUI, ledger)[0]).toMatchObject({ expected: 100, difference: -60 });
  expect(summarizeMonth(ledger, '2027-01').spent).toBe(0);
});
