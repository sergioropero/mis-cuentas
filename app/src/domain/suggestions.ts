import { balanceHistory } from './balances';
import { dayOf, daysBetween } from './dates';
import { loanStatuses } from './loans';
import { sum } from './money';
import { isSamePerson } from './names';
import { type SubscriptionCandidate, subscriptionCandidates } from './subscriptions';
import { byNewest, hasNamedCounterparty, isAccepted, isIncome } from './transactions';
import type { Account, Ledger, Loan, Transaction } from './types';

export type Suggestion =
  | { type: 'identifyPerson'; key: string; name: string; transactions: Transaction[]; total: number }
  | { type: 'loanRepayment'; transaction: Transaction; loan: Loan; pending: number }
  | { type: 'subscription'; candidate: SubscriptionCandidate }
  | { type: 'investmentMatured'; account: Account }
  | { type: 'countCash'; account: Account; daysSinceCount: number | null };

type SuggestionSource = (ledger: Ledger, today: string) => Suggestion[];

const TRANSFERS_BEFORE_ASKING = 3;
const UNREVIEWED_INCOME = 'Otros ingresos';

const maturedInvestments: SuggestionSource = (ledger, today) =>
  ledger.accounts
    .filter(({ kind, archived, maturityDate }) => kind === 'investment' && !archived && maturityDate !== '' && maturityDate <= dayOf(today))
    .map((account) => ({ type: 'investmentMatured', account }));

const possibleRepayments: SuggestionSource = (ledger) => {
  const openLoans = loanStatuses(ledger).filter((status) => !status.settled);
  return ledger.transactions
    .filter((transaction) => isIncome(transaction) && transaction.category === UNREVIEWED_INCOME)
    .flatMap((transaction) => {
      const match = openLoans.find(({ loan }) => transaction.date >= loan.date && isSamePerson(loan.person, transaction.counterparty));
      return match ? [{ type: 'loanRepayment' as const, transaction, loan: match.loan, pending: match.pending }] : [];
    });
};

const frequentRecipients: SuggestionSource = (ledger) => {
  const answeredKeys = new Set(ledger.rules.filter((rule) => rule.type || rule.dismissed).map((rule) => rule.key));
  const transfers = ledger.transactions
    .filter((transaction) => transaction.type === 'sent' && isAccepted(transaction) && hasNamedCounterparty(transaction))
    .filter((transaction) => !answeredKeys.has(transaction.key))
    .sort(byNewest);
  return [...Map.groupBy(transfers, (transfer) => transfer.key)]
    .filter(([, transactions]) => transactions.length >= TRANSFERS_BEFORE_ASKING)
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([key, transactions]) => ({
      type: 'identifyPerson',
      key,
      transactions,
      name: transactions[0]!.counterparty,
      total: sum(transactions.map((transaction) => transaction.amount)),
    }));
};

const possibleSubscriptions: SuggestionSource = (ledger, today) =>
  subscriptionCandidates(ledger, today).map((candidate) => ({ type: 'subscription', candidate }));

const cashCounts: SuggestionSource = (ledger, today) =>
  ledger.accounts
    .filter((account) => account.kind === 'cash' && !account.archived)
    .flatMap((account) => {
      const lastCount = balanceHistory(account.id, ledger).at(-1);
      const daysSinceCount = lastCount ? daysBetween(lastCount.date, today) : null;
      const isDue = daysSinceCount === null || daysSinceCount >= ledger.settings.cashCountDays;
      return isDue ? [{ type: 'countCash' as const, account, daysSinceCount }] : [];
    });

/** Ordered by urgency. Add a source here to suggest something new. */
const SOURCES: SuggestionSource[] = [maturedInvestments, possibleRepayments, frequentRecipients, possibleSubscriptions, cashCounts];

export const suggestionsFor = (ledger: Ledger, today: string): Suggestion[] => SOURCES.flatMap((source) => source(ledger, today));
