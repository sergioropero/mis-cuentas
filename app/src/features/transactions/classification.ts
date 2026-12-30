import type { ClassifyTransaction } from '../../data/commands';
import type { AppLedger } from '../../data/ledgerSchema';
import { hasNamedCounterparty, isOutgoing } from '../../domain/transactions';
import type { Account, Transaction, TransactionType } from '../../domain/types';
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
}

const OUTGOING_OPTIONS: Option<TransactionType>[] = [
  ['purchase', 'Gasto'],
  ['sent', 'Envío personal'],
  ['ownTransfer', 'Entre mis cuentas'],
  ['cardPayment', 'Pago de tarjeta'],
];
const INCOMING_OPTIONS: Option<TransactionType>[] = [
  ['income', 'Ingreso'],
  ['ownTransfer', 'Entre mis cuentas'],
];
const GENERIC_CATEGORY = 'Transferencias';

export const typeOptions = (transaction: Transaction) => (isOutgoing(transaction) ? OUTGOING_OPTIONS : INCOMING_OPTIONS);
export const needsAccount = (type: TransactionType) => type === 'ownTransfer' || type === 'cardPayment';

/** With `identify`, the owner came to answer who a frequent recipient is: suggest that it was a purchase. */
export function initialClassification(transaction: Transaction, ledger: AppLedger, identify: boolean): Classification {
  return {
    type: identify && transaction.type === 'sent' ? 'purchase' : transaction.type,
    category: identify && transaction.category === GENERIC_CATEGORY ? '' : transaction.category,
    note: transaction.note,
    alias: aliasOf(transaction, ledger),
    remember: identify && hasNamedCounterparty(transaction),
    otherAccountId: isOutgoing(transaction) ? transaction.toAccountId : transaction.fromAccountId,
  };
}

export function accountOptions(transaction: Transaction, type: TransactionType, accounts: Account[]): Account[] {
  const isCandidate = (account: Account) => (account.kind === 'card') === (type === 'cardPayment');
  return accounts.filter((account) => account.id !== transaction.accountId && !account.archived && isCandidate(account));
}

export function isComplete({ type, category, otherAccountId }: Classification, transaction: Transaction, accounts: Account[]): boolean {
  if (!needsAccount(type)) return category !== '';
  return accountOptions(transaction, type, accounts).some((account) => account.id === otherAccountId);
}

export function toCommand(
  transaction: Transaction,
  ledger: AppLedger,
  { otherAccountId, ...answers }: Classification,
): ClassifyTransaction {
  const base = { action: 'classifyTransaction', id: transaction.id, ...answers } as const;
  const alias = answers.remember ? answers.alias : aliasOf(transaction, ledger);
  return needsAccount(answers.type) ? { ...base, alias, category: '', remember: false, otherAccountId } : { ...base, alias };
}
