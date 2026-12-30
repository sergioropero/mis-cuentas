import { describe, expect, it } from 'vitest';
import { sampleLedger } from '../../data/sampleLedger';
import { aLoan, aTransaction, TODAY } from '../../testing/builders';
import { initialClassification, isComplete, toCommand, typeOptions } from './classification';

const ledger = { ...sampleLedger(TODAY), loans: [] };
const sent = aTransaction('sent', 'Nequi>', 100000, '10 08:00', { counterparty: 'Laura' });
const received = aTransaction('income', '>Nequi', 50000, '12 08:00', { counterparty: 'LAURA PEREZ', category: 'Otros ingresos' });
const typesOf = (options: ReturnType<typeof typeOptions>) => options.map(([type]) => type);

describe('loans', () => {
  it('a transfer becomes a loan to that person', () => {
    const answers = { ...initialClassification(sent, ledger), type: 'loan' } as const;
    expect(toCommand(sent, ledger, answers)).toMatchObject({ action: 'saveLoan', person: 'Laura', transactionId: sent.id });
    expect(isComplete({ ...answers, person: ' ' }, sent, ledger)).toBe(false);
  });
  it('money received repays a loan only when someone owes', () => {
    const loan = aLoan();
    const owed = { ...ledger, loans: [loan] };
    expect(typesOf(typeOptions(received, ledger))).not.toContain('loanRepayment');
    expect(typesOf(typeOptions(received, owed))).toContain('loanRepayment');
    const answers = initialClassification(received, owed, { repays: loan.id });
    expect(answers.type).toBe('loanRepayment');
    expect(toCommand(received, owed, answers)).toEqual({ action: 'markAsRepayment', id: received.id, loanId: loan.id });
  });
  it('is only offered in pesos', () =>
    expect(typesOf(typeOptions({ ...sent, currency: 'USD' }, ledger))).toEqual(['purchase', 'sent', 'ownTransfer', 'cardPayment']));
});

describe('cash exchange', () => {
  const answers = { ...initialClassification(sent, ledger), type: 'cashExchange' } as const;
  it('starts as if everything came back', () => {
    expect(answers.received).toBe(100000);
    expect(isComplete({ ...answers, person: '' }, sent, ledger)).toBe(true);
  });
  it('asks who owes the rest, and never accepts more than what was sent', () => {
    expect(isComplete({ ...answers, received: 60000, person: '' }, sent, ledger)).toBe(false);
    expect(isComplete({ ...answers, received: 60000 }, sent, ledger)).toBe(true);
    expect(isComplete({ ...answers, received: 100001 }, sent, ledger)).toBe(false);
    expect(isComplete({ ...answers, received: null }, sent, ledger)).toBe(false);
  });
  it('remembers what was received when it is opened again', () => {
    const exchange = { ...sent, type: 'cashExchange' } as const;
    const loan = aLoan({ amount: 40000, reason: 'cashExchange', transactionId: sent.id, person: 'Ana' });
    const saved = { ...ledger, loans: [loan] };
    const reopened = initialClassification(exchange, saved);
    expect(reopened).toMatchObject({ type: 'cashExchange', received: 60000, person: 'Ana' });
    expect(toCommand(exchange, saved, reopened)).toMatchObject({ loanId: loan.id });
  });
});
