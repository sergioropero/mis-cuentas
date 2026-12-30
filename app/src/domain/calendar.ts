import { accountBalance } from './balances';
import { cardStatus } from './cards';
import { dayInMonth, dayNumberOf, dayOf, daysInMonth, monthOf, weekdayIndex } from './dates';
import { sum } from './money';
import { spentByDay } from './spending';
import { subscriptionStatuses } from './subscriptions';
import { byNewest, isIncome, isPurchase } from './transactions';
import type { Account, Ledger, Statement, Transaction } from './types';

export type CalendarEventType = 'income' | 'cardPayment' | 'cardCutoff' | 'subscription' | 'investmentInterest' | 'investmentMaturity';

export interface CalendarEvent {
  type: CalendarEventType;
  date: string;
  name: string;
  amount: number | null;
  currency: string;
}

export interface CalendarDay {
  date: string;
  spent: number;
  events: CalendarEvent[];
  transactions: Transaction[];
}

export interface CalendarMonth {
  month: string;
  leadingBlanks: number;
  days: CalendarDay[];
  spent: number;
}

interface CalendarContext {
  ledger: Ledger;
  month: string;
  today: string;
}
type EventSource = (context: CalendarContext) => CalendarEvent[];

const activeAccounts = (ledger: Ledger, kind: Account['kind']) =>
  ledger.accounts.filter((account) => account.kind === kind && !account.archived);

const incomeEvents: EventSource = ({ ledger }) =>
  ledger.transactions
    .filter(isIncome)
    .map(({ date, counterparty, amount, currency }) => ({ type: 'income', date: dayOf(date), name: counterparty, amount, currency }));

const cutoffEvents: EventSource = ({ ledger, month }) =>
  activeAccounts(ledger, 'card').flatMap((card) => {
    const known = ledger.statements
      .filter((statement) => statement.accountId === card.id && statement.cutoffDate)
      .map((statement) => statement.cutoffDate);
    const hasCutoffThisMonth = known.some((date) => monthOf(date) === month);
    const dates = card.cutoffDay !== null && !hasCutoffThisMonth ? [...known, dayInMonth(month, card.cutoffDay)] : known;
    return dates.map((date) => ({ type: 'cardCutoff' as const, date, name: card.name, amount: null, currency: card.currency }));
  });

const paymentEvents: EventSource = ({ ledger, today }) =>
  activeAccounts(ledger, 'card').flatMap((card) => {
    const current = cardStatus(card, ledger, today);
    const amountOf = (statement: Statement) =>
      current.statement?.id === statement.id && current.status !== 'paid' ? current.amountDue : statement.total;
    return ledger.statements
      .filter((statement) => statement.accountId === card.id && statement.dueDate)
      .map((statement) => ({
        type: 'cardPayment' as const,
        date: statement.dueDate,
        name: card.name,
        amount: amountOf(statement),
        currency: card.currency,
      }));
  });

const investmentEvents: EventSource = ({ ledger, month, today }) =>
  activeAccounts(ledger, 'investment')
    .filter((account) => account.maturityDate)
    .flatMap((account): CalendarEvent[] => {
      const { name, currency, maturityDate, expectedInterest, interestPayout } = account;
      const interest = expectedInterest ?? 0;
      if (monthOf(maturityDate) === month) {
        const capital = accountBalance(account, ledger)?.amount ?? 0;
        return [{ type: 'investmentMaturity', date: maturityDate, name, amount: capital + interest || null, currency }];
      }
      const paysThisMonth = interestPayout === 'monthly' && month >= monthOf(today) && month < monthOf(maturityDate);
      return paysThisMonth
        ? [{ type: 'investmentInterest', date: dayInMonth(month, dayNumberOf(maturityDate)), name, amount: interest || null, currency }]
        : [];
    });

const expectedSubscriptionEvents: EventSource = ({ ledger, month, today }) =>
  subscriptionStatuses(ledger, today).map(({ subscription, charge }) => {
    const date = charge && monthOf(charge.date) === month ? dayOf(charge.date) : dayInMonth(month, subscription.day);
    return { type: 'subscription', date, name: subscription.name, amount: subscription.amount, currency: subscription.currency };
  });

const chargedSubscriptionEvents: EventSource = ({ ledger }) =>
  ledger.transactions.filter(isPurchase).flatMap(({ key, date, amount, currency }) => {
    const subscription = ledger.subscriptions.find((candidate) => candidate.key === key && candidate.status !== 'dismissed');
    return subscription ? [{ type: 'subscription' as const, date: dayOf(date), name: subscription.name, amount, currency }] : [];
  });

const subscriptionEvents: EventSource = (context) =>
  context.month >= monthOf(context.today) ? expectedSubscriptionEvents(context) : chargedSubscriptionEvents(context);

const EVENT_SOURCES: EventSource[] = [incomeEvents, cutoffEvents, paymentEvents, investmentEvents, subscriptionEvents];

export function calendarMonth(ledger: Ledger, month: string, today: string): CalendarMonth {
  const spent = spentByDay(ledger);
  const events = Map.groupBy(
    EVENT_SOURCES.flatMap((source) => source({ ledger, month, today })),
    (event) => event.date,
  );
  const transactions = Map.groupBy(ledger.transactions, (transaction) => dayOf(transaction.date));
  const days = Array.from({ length: daysInMonth(month) }, (_, index): CalendarDay => {
    const date = dayInMonth(month, index + 1);
    return {
      date,
      spent: spent[date] ?? 0,
      events: events.get(date) ?? [],
      transactions: [...(transactions.get(date) ?? [])].sort(byNewest),
    };
  });
  return { month, leadingBlanks: weekdayIndex(`${month}-01`), days, spent: sum(days.map((day) => day.spent)) };
}
