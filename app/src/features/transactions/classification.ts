import { type Command, newId } from '../../data/commands';
import type { AppLedger } from '../../data/ledgerSchema';
import { type LoanStatus, loanStatuses } from '../../domain/loans';
import { LOCAL_CURRENCY } from '../../domain/money';
import { hasNamedCounterparty, isLoanRelated, isOutgoing } from '../../domain/transactions';
import type { Account, Loan, Transaction, TransactionType } from '../../domain/types';
import type { Option } from '../../ui/ChoiceChips';
import { aliasOf } from './describeTransaction';

/** The answers in the form that says what a transaction was. */
export interface Classification {
  type: TransactionType;
  category: string;
  note: string;
  alias: string;
  remember: boolean;
  otherAccountId: string;
  /** Who received a loan, or still owes part of a cash exchange. */
  person: string;
  /** Bills received in a cash exchange. */
  received: number | null;
  /** The loan that this money repays. */
  loanId: string;
}

/** Why the owner opened the transaction, when the app asked. */
export interface ClassificationHint {
  /** To say who a frequent recipient is. */
  identifies?: boolean;
  /** To confirm that it repays this loan. */
  repays?: string;
}

const OUTGOING_OPTIONS: Option<TransactionType>[] = [
  ['purchase', 'Gasto'],
  ['sent', 'Envío personal'],
  ['ownTransfer', 'Entre mis cuentas'],
  ['cardPayment', 'Pago de tarjeta'],
  ['loan', 'Préstamo'],
  ['cashExchange', 'Cambio por efectivo'],
];
const INCOMING_OPTIONS: Option<TransactionType>[] = [
  ['income', 'Ingreso'],
  ['ownTransfer', 'Entre mis cuentas'],
  ['loanRepayment', 'Me devolvieron'],
];
const GENERIC_CATEGORY = 'Transferencias';

/** The loans that this money can repay: the open ones, and the one it already repays. */
export const repayableLoans = (transaction: Transaction, ledger: AppLedger): LoanStatus[] =>
  loanStatuses(ledger).filter(({ loan, settled }) => loan.id === transaction.loanId || !settled);

const isPossible = (type: TransactionType, transaction: Transaction, ledger: AppLedger): boolean => {
  if (isLoanRelated(type) && transaction.currency !== LOCAL_CURRENCY) return false;
  return type !== 'loanRepayment' || repayableLoans(transaction, ledger).length > 0;
};

export const typeOptions = (transaction: Transaction, ledger: AppLedger) =>
  (isOutgoing(transaction) ? OUTGOING_OPTIONS : INCOMING_OPTIONS).filter(([type]) => isPossible(type, transaction, ledger));
export const needsAccount = (type: TransactionType) => type === 'ownTransfer' || type === 'cardPayment';

const loanOf = (transaction: Transaction, ledger: AppLedger): Loan | undefined =>
  ledger.loans.find((loan) => loan.transactionId === transaction.id);

function suggestedType({ type }: Transaction, { identifies, repays }: ClassificationHint): TransactionType {
  if (repays) return 'loanRepayment';
  return identifies && type === 'sent' ? 'purchase' : type;
}

function receivedInCash(transaction: Transaction, loan: Loan | undefined): number {
  return transaction.type === 'cashExchange' && loan ? transaction.amount - loan.amount : transaction.amount;
}

export function initialClassification(transaction: Transaction, ledger: AppLedger, hint: ClassificationHint = {}): Classification {
  const loan = loanOf(transaction, ledger);
  const alias = aliasOf(transaction, ledger);
  const { category, note, loanId } = transaction;
  return {
    type: suggestedType(transaction, hint),
    category: hint.identifies && category === GENERIC_CATEGORY ? '' : category,
    note,
    alias,
    remember: !!hint.identifies && hasNamedCounterparty(transaction),
    otherAccountId: isOutgoing(transaction) ? transaction.toAccountId : transaction.fromAccountId,
    person: loan?.person ?? (alias || transaction.counterparty),
    received: receivedInCash(transaction, loan),
    loanId: hint.repays || loanId || (repayableLoans(transaction, ledger)[0]?.loan.id ?? ''),
  };
}

/** Only in the same currency: an exchange also needs to know how much entered. */
export function accountOptions(transaction: Transaction, type: TransactionType, accounts: Account[]): Account[] {
  const currency = accounts.find((account) => account.id === transaction.accountId)?.currency;
  const isCandidate = (account: Account) => (account.kind === 'card') === (type === 'cardPayment') && account.currency === currency;
  return accounts.filter((account) => account.id !== transaction.accountId && !account.archived && isCandidate(account));
}

const isExchangeComplete = ({ received, person }: Classification, { amount }: Transaction) =>
  received !== null && received <= amount && (received === amount || person.trim() !== '');

export function isComplete(answers: Classification, transaction: Transaction, ledger: AppLedger): boolean {
  const { type, category, otherAccountId, person, loanId } = answers;
  if (type === 'loan') return person.trim() !== '';
  if (type === 'cashExchange') return isExchangeComplete(answers, transaction);
  if (type === 'loanRepayment') return ledger.loans.some((loan) => loan.id === loanId);
  if (!needsAccount(type)) return category !== '';
  return accountOptions(transaction, type, ledger.accounts).some((account) => account.id === otherAccountId);
}

/** Loans and cash exchanges have their own commands, because they also create or change what someone owes. */
function toLoanCommand(transaction: Transaction, ledger: AppLedger, answers: Classification): Command | null {
  const { id, amount, date } = transaction;
  const person = answers.person.trim();
  const loanId = loanOf(transaction, ledger)?.id ?? newId('loan');
  if (answers.type === 'loan') return { action: 'saveLoan', id: loanId, person, amount, date, transactionId: id };
  if (answers.type === 'cashExchange') return { action: 'markAsCashExchange', id, received: answers.received ?? 0, loanId, person };
  return answers.type === 'loanRepayment' ? { action: 'markAsRepayment', id, loanId: answers.loanId } : null;
}

export function toCommand(transaction: Transaction, ledger: AppLedger, answers: Classification): Command {
  const loanCommand = toLoanCommand(transaction, ledger, answers);
  if (loanCommand) return loanCommand;
  const { type, category, note, remember, otherAccountId } = answers;
  const alias = remember ? answers.alias : aliasOf(transaction, ledger);
  const base = { action: 'classifyTransaction', id: transaction.id, type, note, alias } as const;
  return needsAccount(type) ? { ...base, category: '', remember: false, otherAccountId } : { ...base, category, remember };
}
