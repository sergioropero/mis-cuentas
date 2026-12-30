import { describe, expect, it } from 'vitest';
import { aBalance, aLedger, aLoan, anAccount, aTransaction, TODAY } from '../testing/builders';
import { counterpartyKey, isSamePerson } from './names';
import { suggestionsFor } from './suggestions';
import type { Ledger } from './types';

const recentCount = [aBalance('Efectivo', 0, '14 08:00')];
const suggest = (overrides: Partial<Ledger>, today = TODAY) => suggestionsFor(aLedger({ balances: recentCount, ...overrides }), today);

describe('identifyPerson', () => {
  const transfers = ['2026-12-04', '2026-12-15', '2026-12-22'].map((day) =>
    aTransaction('sent', 'Nequi>', 30000, `${day} 08:00`, { counterparty: 'Marta R' }),
  );
  it('asks on the third transfer', () => {
    expect(suggest({ transactions: transfers.slice(1) })).toEqual([]);
    expect(suggest({ transactions: transfers })[0]).toMatchObject({ type: 'identifyPerson', name: 'Marta R', total: 90000 });
  });
  it('stays quiet when dismissed or when there is no name', () => {
    expect(suggest({ transactions: transfers, rules: [{ key: 'MARTA R', type: '', category: '', alias: '', dismissed: true }] })).toEqual(
      [],
    );
    expect(suggest({ transactions: transfers.map((transfer) => ({ ...transfer, key: 'MOVIMIENTO NEQUI' })) })).toEqual([]);
  });
});

it('recognizes a repayment from someone who owes', () => {
  const loans = [aLoan({ person: 'Camilo', amount: 50000, date: '2027-01-12 08:00' })];
  const received = (counterparty: string, moment = '14 08:00', category = 'Otros ingresos') =>
    aTransaction('income', '>Nequi', 50000, moment, { counterparty, category });
  expect(suggest({ loans, transactions: [received('CAMILO PÉREZ')] })[0]).toMatchObject({ type: 'loanRepayment', pending: 50000 });
  expect(
    suggest({ loans, transactions: [received('Camilotex'), received('Camilo', '11 08:00'), received('Camilo', '14 08:00', 'Regalos')] }),
  ).toEqual([]);
});

it('asks to count cash after 15 days or when it was never counted', () => {
  const balances = [aBalance('Efectivo', 0, '01 23:00')];
  expect(suggest({ balances }, '2027-01-15 08:00')).toEqual([]);
  expect(suggest({ balances }, '2027-01-16 00:01')[0]).toMatchObject({ type: 'countCash', daysSinceCount: 15 });
  expect(suggest({ balances: [] })[0]).toMatchObject({ daysSinceCount: null });
});

it('reports a matured investment on the day itself', () => {
  const accounts = [anAccount('investment', 'investment', { maturityDate: '2027-03-31' })];
  expect(suggest({ accounts }, '2027-03-30 23:59')).toEqual([]);
  expect(suggest({ accounts }, '2027-03-31 00:01')[0]).toMatchObject({ type: 'investmentMatured' });
});

it('compares names', () => {
  expect(isSamePerson('', 'Ana')).toBe(false);
  expect(isSamePerson('ana perez', 'ANA MARÍA PÉREZ')).toBe(true);
  expect(counterpartyKey('  Café *Ñandú, S.A. ')).toBe('CAFE NANDU S A');
});
