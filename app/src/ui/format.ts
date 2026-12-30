/** Everything the owner reads is formatted here, in Colombian Spanish. */
import { dayOf, daysBetween } from '../domain/dates';
import { LOCAL_CURRENCY } from '../domain/money';

const LOCALE = 'es-CO';
const wholeNumber = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const oneDecimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const ROUNDS_TO_A_MILLION = 999500;

const SYMBOLS: Record<string, string> = { [LOCAL_CURRENCY]: '$', USD: 'US$ ', EUR: '€' };
export const currencySymbol = (currency: string) => SYMBOLS[currency] ?? `${currency} `;

/** $1.250.000, −$18.000, US$ 20,00, €20,00 */
export function formatMoney(amount: number, currency = LOCAL_CURRENCY): string {
  const formatter = currency === LOCAL_CURRENCY ? wholeNumber : withCents;
  return `${amount < 0 ? '−' : ''}${currencySymbol(currency)}${formatter.format(Math.abs(amount))}`;
}

export const formatThousands = (value: number) => wholeNumber.format(value);

/** For small spaces: 18 mil, 1,2 M */
export function formatCompact(amount: number): string {
  if (amount >= ROUNDS_TO_A_MILLION) return `${oneDecimal.format(amount / 1e6)} M`;
  if (amount >= 1000) return `${Math.round(amount / 1000)} mil`;
  return amount > 0 ? `$${Math.round(amount)}` : '';
}

function dateFormatter(options: Intl.DateTimeFormatOptions): (date: string) => string {
  const formatter = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...options });
  return (date) => formatter.format(new Date(`${dayOf(date)}T12:00:00Z`)).replace(',', '');
}
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const weekday = dateFormatter({ weekday: 'long', day: 'numeric', month: 'long' });
const monthName = dateFormatter({ month: 'long' });

/** 20 de enero */
export const formatDay = dateFormatter({ day: 'numeric', month: 'long' });
/** Viernes 15 de enero */
export const formatWeekday = (date: string) => capitalize(weekday(date));
/** Enero */
export const formatMonth = (month: string) => capitalize(monthName(`${month}-01`));

/** Hoy, Ayer, Martes 12, 20 de diciembre */
export function formatRelativeDay(date: string, today: string): string {
  const daysAgo = daysBetween(date, today);
  if (daysAgo === 0) return 'Hoy';
  if (daysAgo === 1) return 'Ayer';
  if (daysAgo === -1) return 'Mañana';
  return daysAgo > 1 && daysAgo < 7 ? formatWeekday(date).split(' de ')[0]! : formatDay(date);
}

export const pluralize = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
