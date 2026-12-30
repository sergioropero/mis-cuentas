import type { AppLedger } from '../../data/ledgerSchema';
import { counterpartyKey } from '../../domain/names';
import { byNewest, isBetweenOwnAccounts, isExpense, isIncome } from '../../domain/transactions';
import type { Transaction } from '../../domain/types';
import type { Option } from '../../ui/ChoiceChips';
import { formatMoney } from '../../ui/format';

export type TransactionFilter = 'all' | 'expenses' | 'income' | 'internal';
export const FILTER_OPTIONS: Option<TransactionFilter>[] = [
  ['all', 'Todos'],
  ['expenses', 'Gastos'],
  ['income', 'Ingresos'],
  ['internal', 'Entre cuentas'],
];
/** What the address asks for, or everything. */
export const initialFilter = (requested: string | null): TransactionFilter =>
  FILTER_OPTIONS.find(([filter]) => filter === requested)?.[0] ?? 'all';

const PREDICATES: Record<TransactionFilter, (transaction: Transaction) => boolean> = {
  all: () => true,
  expenses: isExpense,
  income: isIncome,
  internal: (transaction) => isBetweenOwnAccounts(transaction.type),
};
const MIN_DIGITS = 3;
const digitsOf = (text: string) => text.replace(/\D/g, '');

/** Matches names, categories, notes and amounts, without caring about accents or separators. */
function searchPredicate(query: string, ledger: AppLedger): (transaction: Transaction) => boolean {
  if (!query.trim()) return () => true;
  const words = counterpartyKey(query);
  const digits = digitsOf(query);
  const aliases = new Map(ledger.rules.map((rule) => [rule.key, rule.alias]));
  const accountNames = new Map(ledger.accounts.map((account) => [account.id, account.name]));
  return ({ counterparty, category, note, accountId, key, amount, currency }) => {
    const texts = [counterparty, category, note, accountNames.get(accountId) ?? accountId, aliases.get(key) ?? ''];
    const matchesText = words !== '' && texts.some((text) => counterpartyKey(text).includes(words));
    const matchesAmount = digits.length >= MIN_DIGITS && digitsOf(formatMoney(amount, currency)).includes(digits);
    return matchesText || matchesAmount;
  };
}

export function filterTransactions(ledger: AppLedger, filter: TransactionFilter, query: string): Transaction[] {
  const matchesSearch = searchPredicate(query, ledger);
  return ledger.transactions.filter((transaction) => PREDICATES[filter](transaction) && matchesSearch(transaction)).sort(byNewest);
}
