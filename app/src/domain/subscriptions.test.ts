import { describe, expect, it } from 'vitest';
import { aLedger, aSubscription, aTransaction, TODAY } from '../testing/builders';
import { subscriptionCandidates, subscriptionStatuses, subscriptionTotals } from './subscriptions';
import type { Transaction } from './types';

const charge = (day: string, amount = 38900, overrides: Partial<Transaction> = {}) =>
  aTransaction('purchase', 'TC Davibank>', amount, `${day} 08:00`, { counterparty: 'Video', ...overrides });
const statusWith = (transactions: Transaction[], today = TODAY) =>
  subscriptionStatuses(aLedger({ subscriptions: [aSubscription()], transactions }), today)[0];

describe('subscriptionStatuses', () => {
  it('detects an increase before the next charge', () =>
    expect(statusWith([charge('2026-11-22'), charge('2026-12-22', 44900)])).toMatchObject({
      status: 'upcoming',
      increase: 6000,
      nextCharge: '2027-01-22',
    }));
  it('moves to next month once charged', () =>
    expect(statusWith([charge('2027-01-14')])).toMatchObject({ status: 'charged', nextCharge: '2027-02-22' }));
  it('reports a rejected charge', () => expect(statusWith([charge('2026-12-22', 44900, { status: 'rejected' })])?.status).toBe('rejected'));
  it('is late after the expected day', () => expect(statusWith([], '2027-01-25 08:00')?.status).toBe('late'));
  it('adds only active subscriptions', () =>
    expect(
      subscriptionTotals(aLedger({ subscriptions: [aSubscription(), aSubscription({ id: 'other', status: 'cancelled' })] }), TODAY),
    ).toMatchObject({ monthly: 44900, remainingThisMonth: 44900 }));
});

describe('subscriptionCandidates', () => {
  const coffee = (day: string) => charge(day, 5000, { counterparty: 'Café' });
  const gym = (day: string, amount = 79900) => charge(day, amount, { counterparty: 'Gimnasio' });
  const keysFrom = (transactions: Transaction[], subscriptions = [aSubscription()]) =>
    subscriptionCandidates(aLedger({ transactions, subscriptions }), TODAY).map(({ key }) => key);

  it('finds a monthly charge and skips a place visited often', () =>
    expect(keysFrom([gym('2026-11-10'), gym('2026-12-10'), coffee('2026-11-10'), coffee('2026-12-10'), coffee('2026-12-12')])).toEqual([
      'GIMNASIO',
    ]));
  it('accepts charges on the last day of the month', () => expect(keysFrom([gym('2026-12-31'), gym('2027-01-31')])).toEqual(['GIMNASIO']));
  it('needs similar amounts and dates', () => {
    expect(keysFrom([gym('2026-11-10'), gym('2026-12-10', 200000)])).toEqual([]);
    expect(keysFrom([gym('2026-11-01'), gym('2026-12-20')])).toEqual([]);
  });
  it('does not insist after being dismissed', () =>
    expect(keysFrom([gym('2026-11-10'), gym('2026-12-10')], [aSubscription({ key: 'GIMNASIO', status: 'dismissed' })])).toEqual([]));
});
