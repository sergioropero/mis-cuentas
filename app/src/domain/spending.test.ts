import { describe, expect, it } from 'vitest';
import { aBalance, aLedger, aLoan, aTransaction } from '../testing/builders';
import { budgetStatuses } from './budgets';
import { loanStatuses, totalOwedToMe } from './loans';
import { largestCategories, spentByDay, summarizeMonth, UNEXPLAINED_CASH } from './spending';

const cashCounts = [aBalance('Efectivo', 180000, '01 08:00'), aBalance('Efectivo', 145000, '15 08:00')];

describe('cash', () => {
  it('counts missing cash as spending of that day', () => {
    const ledger = aLedger({ balances: cashCounts });
    expect(summarizeMonth(ledger, '2027-01')).toMatchObject({ spent: 35000, byCategory: { [UNEXPLAINED_CASH]: 35000 } });
    expect(spentByDay(ledger)).toEqual({ '2027-01-15': 35000 });
  });
  it('explains part of the missing cash later without changing the total', () => {
    const ledger = aLedger({
      balances: cashCounts,
      transactions: [aTransaction('purchase', 'Efectivo>', 25000, '10 08:00', { category: 'Restaurantes' })],
    });
    expect(summarizeMonth(ledger, '2027-01')).toMatchObject({
      spent: 35000,
      byCategory: { Restaurantes: 25000, [UNEXPLAINED_CASH]: 10000 },
    });
  });
  it('treats extra cash as neither income nor spending', () =>
    expect(
      summarizeMonth(aLedger({ balances: [aBalance('Efectivo', 100, '01 08:00'), aBalance('Efectivo', 900, '15 08:00')] }), '2027-01'),
    ).toMatchObject({ spent: 0, income: 0 }));
});

it('lending is not spending and being repaid is not income', () => {
  const ledger = aLedger({
    transactions: [
      aTransaction('loan', 'Nequi>', 200000, '02 08:00'),
      aTransaction('loanRepayment', '>Nequi', 80000, '09 08:00', { loanId: 'loan' }),
    ],
    loans: [aLoan()],
  });
  expect(summarizeMonth(ledger, '2027-01')).toMatchObject({ spent: 0, income: 0 });
  expect(loanStatuses(ledger)[0]).toMatchObject({ repaid: 80000, pending: 120000, settled: false });
  expect(totalOwedToMe({ ...ledger, loans: [aLoan({ closed: true })] })).toBe(0);
});

it('budgets use the limit in force and warn at 80 and 100 %', () => {
  const spend = (category: string, amount: number) => aTransaction('purchase', 'Nequi>', amount, '10 08:00', { category });
  const budget = (category: string, limit: number, startMonth = '2026-12') => ({ category, limit, startMonth });
  const ledger = aLedger({
    transactions: [spend('A', 79999), spend('B', 80000), spend('C', 100000), spend('D', 99999)],
    budgets: [
      budget('A', 100000),
      budget('B', 100000),
      budget('C', 50000),
      budget('C', 100000, '2027-01'),
      budget('C', 1, '2027-02'),
      budget('D', 100000),
      budget('E', 10),
      budget('E', 0, '2027-01'),
    ],
  });
  expect(budgetStatuses(ledger, '2027-01').map(({ category, percentage, status }) => [category, percentage, status])).toEqual([
    ['C', 100, 'exceeded'],
    ['D', 99, 'nearLimit'],
    ['B', 80, 'nearLimit'],
    ['A', 79, 'onTrack'],
  ]);
  expect(budgetStatuses(ledger, '2026-12').find(({ category }) => category === 'C')).toMatchObject({ limit: 50000, spent: 0 });
});

it('groups the smaller categories', () => {
  expect(largestCategories({ A: 10, B: 600, C: 300, D: 90, E: 0 }, 2, 'Otras')).toEqual([
    { category: 'B', percentage: 60 },
    { category: 'C', percentage: 30 },
    { category: 'Otras', percentage: 10 },
  ]);
  expect(largestCategories({ A: 1, B: 999 }, 2, 'Otras')).toEqual([
    { category: 'B', percentage: 100 },
    { category: 'A', percentage: 1 },
  ]);
  expect(largestCategories({}, 2, 'Otras')).toEqual([]);
});
