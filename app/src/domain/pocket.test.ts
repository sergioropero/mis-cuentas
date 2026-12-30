import { expect, it } from 'vitest';
import { aBalance, aLedger, anAccount, CARD, NEQUI } from '../testing/builders';
import { pocketOf } from './pocket';

const amounts = (entries: [string, number][]) => entries.map(([id, amount]) => aBalance(id, amount, '01 08:00'));

it('shows the largest accounts and groups the rest', () => {
  const ledger = aLedger({
    balances: amounts([
      ['Nequi', 200],
      ['Bancolombia', 900],
      ['Lulo', 500],
      ['Efectivo', 50],
      ['Global66', 30],
    ]),
  });
  const { largest, others } = pocketOf(ledger, 3);
  expect(largest.map(({ account, amount }) => [account.id, amount])).toEqual([
    ['Bancolombia', 900],
    ['Lulo', 500],
    ['Nequi', 200],
  ]);
  expect(others).toEqual({ count: 2, amount: 80 });
});
it('leaves out cards, investments, other currencies, archived and empty accounts', () => {
  const ledger = aLedger({
    accounts: [
      NEQUI,
      CARD,
      anAccount('empty'),
      anAccount('investment', 'investment'),
      anAccount('dollars', 'bank', { currency: 'USD' }),
      anAccount('old', 'bank', { archived: true }),
    ],
    balances: amounts([
      ['Nequi', 10],
      ['TC Davibank', 20],
      ['empty', 0],
      ['investment', 30],
      ['dollars', 40],
      ['old', 50],
    ]),
  });
  expect(pocketOf(ledger, 3).largest.map(({ account }) => account.id)).toEqual(['Nequi']);
});
