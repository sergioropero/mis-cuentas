import type { AppLedger } from '../../data/ledgerSchema';
import type { Money } from '../../domain/rates';
import { isAccepted, isBetweenOwnAccounts, isOutgoing } from '../../domain/transactions';
import type { Transaction, TransactionType } from '../../domain/types';
import type { ValueTone } from '../../ui/Row';

export interface TransactionDescription {
  icon: string;
  title: string;
  detail: string;
  money: Money;
  /** −1, 1, or 0 when the money only moved between own accounts. */
  sign: -1 | 0 | 1;
  tone: ValueTone;
}

const TYPE_ICONS: Partial<Record<TransactionType, string>> = {
  cardPayment: 'card',
  withdrawal: 'cash',
  cashExchange: 'cash',
  ownTransfer: 'transfer',
  loan: 'loan',
  loanRepayment: 'loan',
};

const accountName = (ledger: AppLedger, id: string) => ledger.accounts.find((account) => account.id === id)?.name ?? id;

function iconOf(transaction: Transaction, ledger: AppLedger): string {
  const categoryIcon = ledger.categories.find((category) => category.name === transaction.category)?.icon;
  return TYPE_ICONS[transaction.type] ?? categoryIcon ?? (transaction.type === 'income' ? 'income' : 'tag');
}

export const aliasOf = (transaction: Transaction, ledger: AppLedger) =>
  ledger.rules.find((rule) => rule.key === transaction.key)?.alias ?? '';

function titleOf(transaction: Transaction, ledger: AppLedger): string {
  const { type, fromAccountId, toAccountId, counterparty } = transaction;
  if (!isBetweenOwnAccounts(type) || !fromAccountId || !toAccountId) return aliasOf(transaction, ledger) || counterparty;
  const destination = accountName(ledger, toAccountId);
  return type === 'cardPayment' ? `Pago de ${destination}` : `De ${accountName(ledger, fromAccountId)} a ${destination}`;
}

function meaningOf(transaction: Transaction): string {
  if (!isAccepted(transaction)) return 'Rechazado';
  if (transaction.receivedAmount !== null) return 'Cambio de moneda';
  if (isBetweenOwnAccounts(transaction.type)) return 'Entre tus cuentas';
  if (transaction.type === 'loan') return 'Préstamo';
  return transaction.type === 'loanRepayment' ? 'Devolución' : transaction.category || 'Sin categoría';
}

function toneOf(transaction: Transaction, sign: number): ValueTone {
  if (!isAccepted(transaction)) return 'rejected';
  if (sign === 0) return 'neutral';
  return sign > 0 && transaction.type === 'income' ? 'positive' : 'normal';
}

/** An exchange is seen in the currency of each account. */
function moneyOf(transaction: Transaction, ledger: AppLedger, viewedFrom?: string): Money {
  const { amount, currency, receivedAmount, toAccountId } = transaction;
  if (receivedAmount === null || viewedFrom !== toAccountId) return { amount, currency };
  return { amount: receivedAmount, currency: ledger.accounts.find((account) => account.id === toAccountId)?.currency ?? currency };
}

/** With `viewedFrom`, describes the transaction as that account sees it. */
export function describeTransaction(transaction: Transaction, ledger: AppLedger, viewedFrom?: string): TransactionDescription {
  const isInternal = isBetweenOwnAccounts(transaction.type);
  const outgoing = viewedFrom ? transaction.fromAccountId === viewedFrom : isOutgoing(transaction);
  const direction = outgoing ? -1 : 1;
  const sign = isInternal && !viewedFrom ? 0 : direction;
  const account = isInternal || viewedFrom ? '' : `, ${accountName(ledger, transaction.accountId)}`;
  return {
    icon: iconOf(transaction, ledger),
    title: titleOf(transaction, ledger),
    detail: meaningOf(transaction) + account,
    money: moneyOf(transaction, ledger, viewedFrom),
    sign,
    tone: toneOf(transaction, sign),
  };
}
