import { expect, it } from 'vitest';
import { overviewOf } from '../domain/overview';
import { sampleLedger } from './sampleLedger';

it.each(['2026-12-30 10:00', '2027-02-28 23:00', '2027-03-01 00:10'])('shows the figures of the design on %s', (today) =>
  expect(overviewOf(sampleLedger(today), today)).toMatchObject({ available: 3209900, invested: 3000000, accountsWithoutBalance: [] }),
);
