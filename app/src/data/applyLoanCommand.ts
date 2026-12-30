import type { Loan, Transaction, TransactionType } from '../domain/types';
import type { CommandOf } from './commands';
import type { AppLedger } from './ledgerSchema';
import { upsert } from './upsert';

const CASH_ACCOUNT_ID = 'Efectivo';

/** Undoes the loan of a transaction that stops being one. The script refuses when part of it was already repaid. */
export const releaseLoan = (ledger: AppLedger, transactionId: string): AppLedger => ({
  ...ledger,
  loans: ledger.loans.filter((loan) => loan.transactionId !== transactionId),
});

const isSameLoan = (id: string) => (loan: Loan) => loan.id === id;

function changeTransaction(ledger: AppLedger, id: string, changes: Partial<Transaction> & { type: TransactionType }): AppLedger {
  return {
    ...ledger,
    transactions: ledger.transactions.map((transaction) =>
      transaction.id === id ? { ...transaction, category: '', loanId: '', ...changes } : transaction,
    ),
  };
}

export function saveLoan(ledger: AppLedger, { id, person, amount, date, transactionId }: CommandOf<'saveLoan'>): AppLedger {
  const source = ledger.transactions.find((transaction) => transaction.id === transactionId);
  if (transactionId && !source) return ledger;
  const existing = ledger.loans.find(isSameLoan(id));
  const loan: Loan = {
    id,
    person,
    amount: source?.amount ?? amount,
    date: source?.date ?? date,
    reason: 'loan',
    transactionId,
    closed: existing?.closed ?? false,
  };
  const released = source && !existing ? releaseLoan(ledger, transactionId) : ledger;
  const converted = source
    ? changeTransaction(released, transactionId, { type: 'loan', fromAccountId: source.accountId, toAccountId: '' })
    : released;
  return { ...converted, loans: upsert(converted.loans, loan, isSameLoan(id)) };
}

export const closeLoan = (ledger: AppLedger, { id, closed }: CommandOf<'closeLoan'>): AppLedger => ({
  ...ledger,
  loans: ledger.loans.map((loan) => (loan.id === id ? { ...loan, closed } : loan)),
});

export function markAsRepayment(ledger: AppLedger, { id, loanId }: CommandOf<'markAsRepayment'>): AppLedger {
  const transaction = ledger.transactions.find((candidate) => candidate.id === id);
  if (!transaction) return ledger;
  return changeTransaction(ledger, id, { type: 'loanRepayment', loanId, fromAccountId: '', toAccountId: transaction.accountId });
}

export function markAsCashExchange(ledger: AppLedger, command: CommandOf<'markAsCashExchange'>): AppLedger {
  const { id, received, loanId, person } = command;
  const transaction = ledger.transactions.find((candidate) => candidate.id === id);
  if (!transaction) return ledger;
  const missing = transaction.amount - received;
  const loan: Loan = {
    id: loanId,
    person: person || transaction.counterparty,
    amount: missing,
    date: transaction.date,
    reason: 'cashExchange',
    transactionId: id,
    closed: false,
  };
  const previous = ledger.loans.find((candidate) => candidate.transactionId === id);
  const released = previous && !(missing >= 1 && previous.id === loanId) ? releaseLoan(ledger, id) : ledger;
  const exchanged = changeTransaction(released, id, {
    type: 'cashExchange',
    fromAccountId: transaction.accountId,
    toAccountId: CASH_ACCOUNT_ID,
  });
  return missing >= 1 ? { ...exchanged, loans: upsert(exchanged.loans, loan, isSameLoan(loanId)) } : exchanged;
}
