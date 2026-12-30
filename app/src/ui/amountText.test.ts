import { expect, it } from 'vitest';
import { amountOf, cleanAmount, textOf, withSeparators } from './amountText';

/** Types one character after another, as the field does. */
function type(characters: string, hasCents = true): string {
  return [...characters].reduce((shown, character) => withSeparators(cleanAmount(shown + character, hasCents)), '');
}

it('accepts cents with a comma or a period', () => {
  expect([type('1234567,89'), type('1234.5'), type(',5'), type('12,345')]).toEqual(['1.234.567,89', '1.234,5', '0,5', '12,34']);
  expect(amountOf(cleanAmount('1.234,5', true))).toBe(1234.5);
});

it('erasing keeps the separators of thousands', () => expect(withSeparators(cleanAmount('1.23', true))).toBe('123'));

it('pesos have no cents', () => expect([type('1234,5', false), type('007', false), type('', false)]).toEqual(['12.345', '7', '']));

it('shows a stored amount', () => {
  expect([textOf(500.25, true), textOf(500.25, false), textOf(null, true)]).toEqual(['500,25', '500', '']);
  expect(amountOf('')).toBeNull();
});
