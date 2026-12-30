import { expect, it } from 'vitest';
import { addDays, addMonths, dayInMonth, weekdayIndex } from './dates';

it('moves across years', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -13)).toBe('2025-12');
  expect(addDays('2026-12-31 23:00', 1)).toBe('2027-01-01');
});
it('uses the last day of short months', () => expect(dayInMonth('2028-02', 31)).toBe('2028-02-29'));
it('starts the week on Monday', () => expect(weekdayIndex('2027-01-15')).toBe(4));
