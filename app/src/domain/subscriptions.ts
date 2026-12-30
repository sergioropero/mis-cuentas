import { addMonths, dayInMonth, dayNumberOf, dayOf, daysBetween, monthOf } from './dates';
import { sum, toPesos } from './money';
import { byOldest, hasNamedCounterparty, isAccepted, isPurchase } from './transactions';
import type { Ledger, Subscription, Transaction } from './types';

export interface SubscriptionStatus {
  subscription: Subscription;
  charge: Transaction | null;
  nextCharge: string;
  status: 'charged' | 'upcoming' | 'late' | 'rejected';
  /** How much the last charge rose over the previous one; 0 when it did not. */
  increase: number;
}

export interface SubscriptionTotals {
  monthly: number;
  remainingThisMonth: number;
  unconverted: number;
}

export interface SubscriptionCandidate {
  key: string;
  name: string;
  amount: number;
  currency: string;
  day: number;
  accountId: string;
}

function lastIncrease(charges: Transaction[]): number {
  const [previous, current] = charges.slice(-2);
  return previous && current && previous.currency === current.currency ? Math.max(0, current.amount - previous.amount) : 0;
}

function statusOf(subscription: Subscription, ledger: Ledger, today: string): SubscriptionStatus {
  const month = monthOf(today);
  const attempts = ledger.transactions.filter(({ type, key }) => type === 'purchase' && key === subscription.key).sort(byOldest);
  const charges = attempts.filter(isAccepted);
  const charge = charges.findLast((transaction) => monthOf(transaction.date) === month) ?? null;
  const lastAttempt = attempts.at(-1);
  const wasRejected = !!lastAttempt && !isAccepted(lastAttempt) && monthOf(lastAttempt.date) >= addMonths(month, -1);
  const expected = dayInMonth(month, subscription.day);
  const pendingStatus = wasRejected ? 'rejected' : expected < dayOf(today) ? 'late' : 'upcoming';
  return {
    subscription,
    charge,
    status: charge ? 'charged' : pendingStatus,
    increase: lastIncrease(charges),
    nextCharge: charge ? dayInMonth(addMonths(month, 1), subscription.day) : expected,
  };
}

export const subscriptionStatuses = (ledger: Ledger, today: string): SubscriptionStatus[] =>
  ledger.subscriptions
    .filter((subscription) => subscription.status === 'active')
    .map((subscription) => statusOf(subscription, ledger, today))
    .sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));

export function subscriptionTotals(ledger: Ledger, today: string): SubscriptionTotals {
  const priced = subscriptionStatuses(ledger, today).map(({ subscription, charge }) => ({
    charged: charge !== null,
    // The last charge is the current price.
    pesos: toPesos((charge ?? subscription).amount, (charge ?? subscription).currency, ledger.settings.usdRate),
  }));
  return {
    monthly: sum(priced.map(({ pesos }) => pesos ?? 0)),
    remainingThisMonth: sum(priced.filter(({ charged }) => !charged).map(({ pesos }) => pesos ?? 0)),
    unconverted: priced.filter(({ pesos }) => pesos === null).length,
  };
}

const MONTHS_TO_INSPECT = 2;
const MAX_AMOUNT_CHANGE = 0.2;
const MONTHLY_GAP = { min: 26, max: 35 };

/** One charge a month in two consecutive months, on similar dates and for a similar amount. */
function looksMonthly(charges: Transaction[]): boolean {
  const hasOnePerMonth = new Set(charges.map((charge) => monthOf(charge.date))).size === charges.length;
  const [previous, current] = charges.slice(-2);
  if (!hasOnePerMonth || !previous || !current || previous.currency !== current.currency) return false;
  const gap = daysBetween(previous.date, current.date);
  const isConsecutive = addMonths(monthOf(previous.date), 1) === monthOf(current.date);
  const isSimilarAmount = Math.abs(current.amount - previous.amount) <= previous.amount * MAX_AMOUNT_CHANGE;
  return isConsecutive && isSimilarAmount && gap >= MONTHLY_GAP.min && gap <= MONTHLY_GAP.max;
}

export function subscriptionCandidates(ledger: Ledger, today: string): SubscriptionCandidate[] {
  const knownKeys = new Set(ledger.subscriptions.map((subscription) => subscription.key));
  const firstMonth = addMonths(monthOf(today), -MONTHS_TO_INSPECT);
  const purchases = ledger.transactions
    .filter((transaction) => isPurchase(transaction) && hasNamedCounterparty(transaction))
    .filter((transaction) => !knownKeys.has(transaction.key) && monthOf(transaction.date) >= firstMonth)
    .sort(byOldest);
  return [...Map.groupBy(purchases, (purchase) => purchase.key)]
    .filter(([, charges]) => looksMonthly(charges))
    .map(([key, charges]) => {
      const { counterparty, amount, currency, date, accountId } = charges.at(-1)!;
      return { key, name: counterparty, amount, currency, day: dayNumberOf(date), accountId };
    });
}
