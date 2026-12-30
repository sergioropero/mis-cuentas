import { expect, it } from 'vitest';
import { ledgerSchema } from './ledgerSchema';

const purchase = { id: 'a', date: '2026-12-01 10:00', accountId: 'Nequi', type: 'purchase', amount: 5000, currency: 'COP' };

it('leaves out damaged rows and keeps the others', () => {
  const rows = [purchase, { ...purchase, amount: 'abc' }, { ...purchase, date: 'ayer' }, { ...purchase, type: 'other' }, null, 7];
  const ledger = ledgerSchema.parse({ version: 2, transactions: rows, accounts: 'nothing', settings: null });
  expect(ledger.transactions).toHaveLength(1);
  expect(ledger.transactions[0]).toMatchObject({ amount: 5000, counterparty: '', toAccountId: '' });
  expect(ledger.accounts).toEqual([]);
  expect(ledger.settings.cashCountDays).toBe(15);
});

it('rejects a script of another version', () => expect(ledgerSchema.safeParse({ version: 1 }).success).toBe(false));
