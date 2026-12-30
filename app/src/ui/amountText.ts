import { formatThousands } from './format';

/** What is being typed in an amount: only digits, and a comma when the currency has cents. */
const MAX_DIGITS = 12;
const CENT_DIGITS = 2;

const onlyDigits = (text: string) => text.replace(/\D/g, '');
const wholePart = (text: string) =>
  onlyDigits(text)
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_DIGITS);

export function cleanAmount(typed: string, hasCents: boolean): string {
  if (!hasCents) return wholePart(typed);
  // Some keyboards only have a period. The separators of thousands are never the last character.
  const [whole = '', ...cents] = typed.replace(/\.$/, ',').split(',');
  if (cents.length === 0) return wholePart(whole);
  return `${wholePart(whole) || '0'},${onlyDigits(cents.join('')).slice(0, CENT_DIGITS)}`;
}

export const amountOf = (text: string): number | null => (text === '' ? null : Number(text.replace(',', '.')));

export function textOf(amount: number | null, hasCents: boolean): string {
  if (amount === null) return '';
  return hasCents ? String(amount).replace('.', ',') : String(Math.round(amount));
}

/** 1234,5 is shown as 1.234,5 */
export function withSeparators(text: string): string {
  const [whole = '', cents] = text.split(',');
  if (!whole) return '';
  return formatThousands(Number(whole)) + (cents === undefined ? '' : `,${cents}`);
}
