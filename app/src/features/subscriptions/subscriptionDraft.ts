import type { SaveSubscription } from '../../data/commands';
import { dayNumberOf } from '../../domain/dates';
import { LOCAL_CURRENCY } from '../../domain/money';
import type { SubscriptionCandidate } from '../../domain/subscriptions';
import type { Subscription, Transaction } from '../../domain/types';

/** The answers in the subscription form. */
export interface SubscriptionDraft {
  name: string;
  amount: number | null;
  day: string;
  accountId: string;
  currency: string;
  /** Recognizes its charges. Empty when it was written by hand: then it comes from the name. */
  key: string;
}

const EMPTY: SubscriptionDraft = { name: '', amount: null, day: '', accountId: '', currency: LOCAL_CURRENCY, key: '' };

export const draftFromSubscription = ({ name, amount, day, accountId, currency, key }: Subscription): SubscriptionDraft => ({
  name,
  amount,
  accountId,
  currency,
  key,
  day: String(day),
});

export const draftFromCharge = (charge: Transaction | undefined): SubscriptionDraft =>
  charge
    ? {
        name: charge.counterparty,
        amount: charge.amount,
        day: String(dayNumberOf(charge.date)),
        accountId: charge.accountId,
        currency: charge.currency,
        key: charge.key,
      }
    : EMPTY;

const isDay = (value: string) => Number(value) >= 1 && Number(value) <= 31;

/** Null while something is missing. */
export function toCommand(draft: SubscriptionDraft, id: string, status: Subscription['status'] = 'active'): SaveSubscription | null {
  const name = draft.name.trim();
  if (!name || !draft.amount || !isDay(draft.day)) return null;
  return { ...draft, action: 'saveSubscription', id, name, amount: draft.amount, day: Number(draft.day), status };
}

/** `dismissed` remembers that a monthly purchase is not a subscription, so it is not suggested again. */
export const answerCandidate = (candidate: SubscriptionCandidate, id: string, status: 'active' | 'dismissed'): SaveSubscription => ({
  ...candidate,
  action: 'saveSubscription',
  id,
  status,
});
