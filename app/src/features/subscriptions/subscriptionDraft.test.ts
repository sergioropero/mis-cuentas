import { expect, it } from 'vitest';
import { aTransaction } from '../../testing/builders';
import { draftFromCharge, toCommand } from './subscriptionDraft';

it('starts from a charge and keeps what recognizes it, even with another name', () => {
  const draft = draftFromCharge(aTransaction('purchase', 'Nequi>', 44900, '22 08:00', { counterparty: 'VIDEO*CO' }));
  expect(toCommand({ ...draft, name: ' Video ' }, 'subscription-1')).toMatchObject({
    name: 'Video',
    key: 'VIDEO*CO',
    amount: 44900,
    day: 22,
    accountId: 'Nequi',
    status: 'active',
  });
});
it('waits for the name, the amount and a real day', () => {
  const complete = { ...draftFromCharge(undefined), name: 'Video', amount: 1000, day: '31' };
  expect(toCommand(complete, 'x')).not.toBeNull();
  for (const missing of [{ name: ' ' }, { amount: null }, { amount: 0 }, { day: '' }, { day: '0' }, { day: '32' }])
    expect(toCommand({ ...complete, ...missing }, 'x')).toBeNull();
});
