import { bogotaNow } from '../../data/clock';
import { type AddTransaction, newId } from '../../data/commands';
import type { AppLedger } from '../../data/ledgerSchema';
import { dayOf } from '../../domain/dates';
import { UNCATEGORIZED } from '../../domain/spending';
import { isExpense } from '../../domain/transactions';
import type { Account, TransactionType } from '../../domain/types';

export type NewTransactionKind = 'purchase' | 'income' | 'ownTransfer';
export interface NewTransaction {
  kind: NewTransactionKind;
  amount: number | null;
  description: string;
  date: string;
  category: string;
  accountId: string;
  otherAccountId: string;
}

const OTHER_INCOME = 'Otros ingresos';
const INCOME_CATEGORIES = ['Nómina', 'Rendimientos', OTHER_INCOME];

/** An investment only moves through transfers, and nobody receives a salary in a credit card. */
const CAN_USE: Record<NewTransactionKind, (account: Account) => boolean> = {
  purchase: ({ kind }) => kind !== 'investment',
  income: ({ kind }) => kind !== 'investment' && kind !== 'card',
  ownTransfer: ({ kind }) => kind !== 'card',
};

const activeAccounts = (ledger: AppLedger) => ledger.accounts.filter((account) => !account.archived).sort((a, b) => a.order - b.order);
export const sourceAccounts = (ledger: AppLedger, kind: NewTransactionKind) => activeAccounts(ledger).filter(CAN_USE[kind]);
const destinationAccounts = (ledger: AppLedger, source: Account | undefined) =>
  activeAccounts(ledger).filter((account) => account.id !== source?.id && account.currency === source?.currency);

/** The most used go first. */
export function categoryNames(ledger: AppLedger, kind: NewTransactionKind): string[] {
  const uses = Map.groupBy(ledger.transactions.filter(isExpense), (transaction) => transaction.category);
  const usesOf = (name: string) => uses.get(name)?.length ?? 0;
  return ledger.categories
    .map((category) => category.name)
    .filter((name) => INCOME_CATEGORIES.includes(name) === (kind === 'income') && name !== UNCATEGORIZED)
    .sort((a, b) => usesOf(b) - usesOf(a));
}

/** Keeps the choices possible when the kind or the account changes. */
export function resolveAccounts(ledger: AppLedger, draft: NewTransaction) {
  const sources = sourceAccounts(ledger, draft.kind);
  const source = sources.find((account) => account.id === draft.accountId) ?? sources[0];
  const destinations = destinationAccounts(ledger, source);
  const destination = destinations.find((account) => account.id === draft.otherAccountId) ?? destinations[0];
  return { sources, source, destinations, destination };
}

function typeOf(kind: NewTransactionKind, destination: Account): TransactionType {
  return kind === 'ownTransfer' && destination.kind === 'card' ? 'cardPayment' : kind;
}

/** Today's transactions keep the time; for previous days it is unknown. */
export function momentOf(day: string): string {
  const now = bogotaNow();
  return day === dayOf(now) ? now : `${day} 12:00`;
}

/** Null while something is missing. */
export function toCommand(ledger: AppLedger, draft: NewTransaction): AddTransaction | null {
  const { source, destination } = resolveAccounts(ledger, draft);
  if (!draft.amount || !source || !draft.date) return null;
  const base = {
    action: 'addTransaction',
    id: newId('manual'),
    amount: draft.amount,
    accountId: source.id,
    date: momentOf(draft.date),
    note: '',
  } as const;
  if (draft.kind === 'ownTransfer') {
    return destination
      ? { ...base, type: typeOf(draft.kind, destination), counterparty: '', category: '', otherAccountId: destination.id }
      : null;
  }
  const counterparty = draft.description.trim();
  const fallback = draft.kind === 'income' ? OTHER_INCOME : UNCATEGORIZED;
  const category = categoryNames(ledger, draft.kind).includes(draft.category) ? draft.category : fallback;
  return counterparty ? { ...base, type: draft.kind, counterparty, category } : null;
}
