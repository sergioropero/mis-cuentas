import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../data/applyCommand';
import type { AppLedger } from '../../data/ledgerSchema';
import { sampleLedger } from '../../data/sampleLedger';
import { overviewOf } from '../../domain/overview';
import { type AccountDraft, createAccountCommands, draftError, initialDraft, isDraftComplete, saveAccountCommand } from './accountDraft';

const TODAY = '2026-12-30 10:00';
const ledger: AppLedger = {
  ...sampleLedger(TODAY),
  accountKeys: [
    { value: '@300', kind: 'key', accountId: 'Nequi' },
    { value: '300', kind: 'key', accountId: 'Nequi' },
    { value: '300', kind: 'accountNumber', accountId: 'Nequi' },
  ],
};
const aDraft = (changes: Partial<AccountDraft>): AccountDraft => ({ ...initialDraft({ ledger }, TODAY), name: 'Ahorro', ...changes });

describe('account form', () => {
  it('explains what is wrong', () => {
    expect(draftError(aDraft({ name: ' nequi ' }), { ledger })).toMatch(/ese nombre/);
    expect(draftError(aDraft({ keys: '@300' }), { ledger })).toMatch(/otra cuenta/);
    expect(draftError(aDraft({ kind: 'card', cutoffDay: '32' }), { ledger })).toMatch(/1 a 31/);
    expect(draftError(aDraft({ kind: 'card', purchaseGoal: '51' }), { ledger })).toMatch(/1 a 50/);
    expect(draftError(aDraft({ kind: 'card', purchaseGoal: '10', goalPeriod: 'billingCycle' }), { ledger })).toMatch(/día de corte/);
    expect(draftError(aDraft({ kind: 'investment', currency: 'USD' }), { ledger })).toMatch(/Primero crea/);
    expect(draftError(aDraft({}), { ledger })).toBeNull();
  });

  it('an investment needs its capital, except when it is edited', () => {
    expect(isDraftComplete(aDraft({ kind: 'investment' }), { ledger })).toBe(false);
    expect(isDraftComplete(aDraft({ kind: 'investment', openingAmount: 1 }), { ledger })).toBe(true);
    expect(isDraftComplete(aDraft({ name: ' ' }), { ledger })).toBe(false);
  });

  it('keeps a key and an account number with the same digits', () => {
    const account = ledger.accounts.find((candidate) => candidate.id === 'Nequi');
    const draft = initialDraft({ ledger, account }, TODAY);
    expect(draft.keys).toBe('@300, 300');
    const { keys } = saveAccountCommand({ ...draft, keys: '300, @nueva' }, { ledger, account });
    expect(keys).toEqual([
      { value: '300', kind: 'key' },
      { value: '300', kind: 'accountNumber' },
      { value: '@nueva', kind: 'key' },
    ]);
  });

  it('investing today moves the money out of the available total', () => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const current = { ...ledger, transactions: [], balances: ledger.balances };
    const draft = aDraft({ kind: 'investment', openingAmount: 600000, returnAccountId: 'Lulo', movesMoneyToday: true });
    const before = overviewOf(current, now);
    const after = overviewOf(
      createAccountCommands(draft, { ledger: current }).reduce<AppLedger>((state, command) => applyCommand(state, command), current),
      now,
    );
    expect([before.inAccounts - after.inAccounts, after.invested - before.invested]).toEqual([600000, 600000]);
  });
});
