import type { Transaction, TransactionType } from './types';

const INCOMING_TYPES: TransactionType[] = ['income', 'loanRepayment'];
const BETWEEN_OWN_ACCOUNTS: TransactionType[] = ['ownTransfer', 'cardPayment', 'withdrawal', 'cashExchange'];
const LOAN_RELATED: TransactionType[] = ['loan', 'loanRepayment', 'cashExchange'];

export const isAccepted = (transaction: Transaction) => transaction.status !== 'rejected';
export const isPurchase = (transaction: Transaction) => isAccepted(transaction) && transaction.type === 'purchase';
export const isExpense = (transaction: Transaction) =>
  isAccepted(transaction) && (transaction.type === 'purchase' || transaction.type === 'sent');
export const isIncome = (transaction: Transaction) => isAccepted(transaction) && transaction.type === 'income';
export const isIncomingType = (type: TransactionType) => INCOMING_TYPES.includes(type);
export const isBetweenOwnAccounts = (type: TransactionType) => BETWEEN_OWN_ACCOUNTS.includes(type);
export const isLoanRelated = (type: TransactionType) => LOAN_RELATED.includes(type);

/** Whether money leaves the account that reported the transaction. */
export function isOutgoing(transaction: Transaction): boolean {
  const hasKnownAccounts = transaction.fromAccountId || transaction.toAccountId;
  return hasKnownAccounts ? transaction.fromAccountId === transaction.accountId : !isIncomingType(transaction.type);
}

/** Notifications without a name get a placeholder such as "Movimiento Nequi". */
export const hasNamedCounterparty = (transaction: Transaction) => transaction.key !== '' && !transaction.key.startsWith('MOVIMIENTO ');

export const byNewest = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date);
export const byOldest = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date);
