import { expect, it } from 'vitest';
import { formatCompact, formatMoney, formatRelativeDay } from './format';

it('formats money', () =>
  expect([formatMoney(1250000), formatMoney(-18000), formatMoney(20, 'USD'), formatMoney(-3000.5, 'EUR')]).toEqual([
    '$1.250.000',
    '−$18.000',
    'US$ 20,00',
    '−€3.000,50',
  ]));

it('formats money for small spaces', () => expect([18000, 3400000, 999600, 0].map(formatCompact)).toEqual(['18 mil', '3,4 M', '1 M', '']));

it('formats days as people say them', () =>
  expect(['2027-01-15', '2027-01-14', '2027-01-12', '2026-12-20'].map((date) => formatRelativeDay(date, '2027-01-15 08:00'))).toEqual([
    'Hoy',
    'Ayer',
    'Martes 12',
    '20 de diciembre',
  ]));
