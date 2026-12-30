import { bogotaNow } from '../../data/clock';
import { type AddTransaction, newId } from '../../data/commands';
import type { AppLedger } from '../../data/ledgerSchema';
import { dayOf } from '../../domain/dates';
import { LOCAL_CURRENCY } from '../../domain/money';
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
  /** In the currency of the other account, when it is not the same. */
  receivedAmount: number | null;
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
const isExchangeBetween = (source: Account | undefined, destination: Account | undefined) =>
  !!source && !!destination && source.currency !== destination.currency;

/** The ones in the same currency go first. Only bank accounts can receive an exchange. */
function destinationAccounts(ledger: AppLedger, source: Account | undefined): Account[] {
  const others = activeAccounts(ledger).filter((account) => account.id !== source?.id);
  return [
    ...others.filter((account) => !isExchangeBetween(source, account)),
    ...others.filter((account) => isExchangeBetween(source, account) && account.kind === 'bank'),
  ];
}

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
  const isExchange = draft.kind === 'ownTransfer' && isExchangeBetween(source, destination);
  return { sources, source, destinations, destination, isExchange };
}

function typeOf(kind: NewTransactionKind, destination: Account): TransactionType {
  return kind === 'ownTransfer' && destination.kind === 'card' ? 'cardPayment' : kind;
}

/** Today's transactions keep the time; for previous days it is unknown. */
export function momentOf(day: string): string {
  const now = bogotaNow();
  return day === dayOf(now) ? now : `${day} 12:00`;
}

type CommandBase = Omit<AddTransaction, 'type' | 'counterparty' | 'category'>;

function transferCommand(base: CommandBase, draft: NewTransaction, destination: Account, isExchange: boolean): AddTransaction | null {
  const transfer = { ...base, type: typeOf(draft.kind, destination), counterparty: '', category: '', otherAccountId: destination.id };
  if (!isExchange) return transfer;
  return draft.receivedAmount ? { ...transfer, receivedAmount: draft.receivedAmount } : null;
}

function expenseOrIncomeCommand(base: CommandBase, draft: NewTransaction, ledger: AppLedger): AddTransaction | null {
  const counterparty = draft.description.trim();
  const fallback = draft.kind === 'income' ? OTHER_INCOME : UNCATEGORIZED;
  const category = categoryNames(ledger, draft.kind).includes(draft.category) ? draft.category : fallback;
  return counterparty ? { ...base, type: draft.kind, counterparty, category } : null;
}

/** Null while something is missing. */
export function toCommand(ledger: AppLedger, draft: NewTransaction): AddTransaction | null {
  const { source, destination, isExchange } = resolveAccounts(ledger, draft);
  if (!draft.amount || !source || !draft.date) return null;
  const base: CommandBase = {
    action: 'addTransaction',
    id: newId('manual'),
    // Pesos have no cents, even if they were typed before choosing the account.
    amount: source.currency === LOCAL_CURRENCY ? Math.round(draft.amount) : draft.amount,
    accountId: source.id,
    date: momentOf(draft.date),
    note: '',
  };
  if (draft.kind !== 'ownTransfer') return expenseOrIncomeCommand(base, draft, ledger);
  return destination ? transferCommand(base, draft, destination, isExchange) : null;
}
