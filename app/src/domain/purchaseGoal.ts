import { addDays, addMonths, dayInMonth, dayOf, daysBetween, daysInMonth, monthOf } from './dates';
import { isPurchase } from './transactions';
import type { Account, Ledger } from './types';

export interface GoalProgress {
  goal: number;
  purchases: number;
  missing: number;
  /** Last day that counts. */
  endsOn: string;
  daysLeft: number;
}

interface Period {
  start: string;
  end: string;
}

function calendarMonth(today: string): Period {
  const month = monthOf(today);
  return { start: dayInMonth(month, 1), end: dayInMonth(month, daysInMonth(month)) };
}

/** Real cutoffs move a few days, so the date in a statement wins over the usual day. */
function billingCycle(card: Account, ledger: Ledger, today: string): Period | null {
  const { cutoffDay } = card;
  if (cutoffDay === null) return null;
  const cutoffIn = (month: string) =>
    ledger.statements.find((statement) => statement.accountId === card.id && monthOf(statement.cutoffDate) === month)?.cutoffDate ??
    dayInMonth(month, cutoffDay);
  const month = monthOf(today);
  const isAfterCutoff = cutoffIn(month) < dayOf(today);
  const [previous, next] = isAfterCutoff ? [month, addMonths(month, 1)] : [addMonths(month, -1), month];
  return { start: addDays(cutoffIn(previous), 1), end: cutoffIn(next) };
}

/** Purchases made with the card in the period that its bank counts. Null when the card has no goal. */
export function goalProgress(card: Account, ledger: Ledger, today: string): GoalProgress | null {
  if (!card.purchaseGoal) return null;
  const period = card.goalPeriod === 'billingCycle' ? billingCycle(card, ledger, today) : calendarMonth(today);
  if (!period) return null;
  const purchases = ledger.transactions.filter(
    (transaction) =>
      isPurchase(transaction) &&
      transaction.fromAccountId === card.id &&
      dayOf(transaction.date) >= period.start &&
      dayOf(transaction.date) <= period.end,
  ).length;
  return {
    goal: card.purchaseGoal,
    purchases,
    missing: Math.max(0, card.purchaseGoal - purchases),
    endsOn: period.end,
    daysLeft: daysBetween(today, period.end),
  };
}
