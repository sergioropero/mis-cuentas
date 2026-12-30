import { sum } from './money';
import { byOldest, isAccepted } from './transactions';
import type { Ledger, Loan, Transaction } from './types';

export interface LoanStatus {
  loan: Loan;
  repayments: Transaction[];
  repaid: number;
  pending: number;
  settled: boolean;
}

function loanStatus(loan: Loan, ledger: Ledger): LoanStatus {
  const repayments = ledger.transactions
    .filter((transaction) => isAccepted(transaction) && transaction.type === 'loanRepayment' && transaction.loanId === loan.id)
    .sort(byOldest);
  const repaid = sum(repayments.map((transaction) => transaction.amount));
  const missing = Math.max(0, loan.amount - repaid);
  const settled = loan.closed || missing < 1;
  return { loan, repayments, repaid, pending: settled ? 0 : missing, settled };
}

export const loanStatuses = (ledger: Ledger): LoanStatus[] =>
  ledger.loans.map((loan) => loanStatus(loan, ledger)).sort((a, b) => a.loan.date.localeCompare(b.loan.date));

export const totalOwedToMe = (ledger: Ledger) => sum(loanStatuses(ledger).map((status) => status.pending));
