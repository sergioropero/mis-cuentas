import { addDays, dayOf } from './dates';
import { LOCAL_CURRENCY, roundToCents, sum } from './money';
import type { Account, Currency, ExchangeRate, Ledger } from './types';

export interface Money {
  amount: number;
  currency: Currency;
}
type WithRates = Pick<Ledger, 'rates'>;
const CHART_DAYS = 7;

/** The rates of a currency, oldest first. */
const ratesOf = ({ rates }: WithRates, currency: Currency) =>
  rates.filter((rate) => rate.currency === currency && rate.pesos > 0).sort((a, b) => a.date.localeCompare(b.date));

/** The rate of that day or the last one before it. For days before the first rate, the first one is the closest. */
export function rateOn(ledger: WithRates, currency: Currency, date: string): ExchangeRate | null {
  const rates = ratesOf(ledger, currency);
  return rates.findLast((rate) => rate.date <= dayOf(date)) ?? rates[0] ?? null;
}

const pesosPerUnit = (ledger: WithRates, currency: Currency, date: string) =>
  currency === LOCAL_CURRENCY ? 1 : (rateOn(ledger, currency, date)?.pesos ?? null);

/** Uses the rate of the day of the money, so past figures do not change every morning. Null when a rate is missing. */
export function convert(ledger: WithRates, money: Money, to: Currency, date: string): number | null {
  if (money.currency === to) return money.amount;
  const from = pesosPerUnit(ledger, money.currency, date);
  const target = pesosPerUnit(ledger, to, date);
  return from === null || target === null ? null : roundToCents((money.amount * from) / target);
}

export const toPesos = (ledger: WithRates, money: Money, date: string) => convert(ledger, money, LOCAL_CURRENCY, date);

export interface RateTrend {
  current: ExchangeRate;
  /** The last days, today included. Null on days without a rate. */
  days: { date: string; pesos: number | null }[];
  lowest: number;
  highest: number;
  /** Against the first day with a rate. */
  change: number;
}

export function weekTrend(ledger: WithRates, currency: Currency, today: string): RateTrend | null {
  const rates = ratesOf(ledger, currency);
  const current = rates.at(-1);
  if (!current) return null;
  const days = Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = addDays(today, index + 1 - CHART_DAYS);
    return { date, pesos: rates.find((rate) => rate.date === date)?.pesos ?? null };
  });
  const known = days.flatMap(({ pesos }) => pesos ?? []);
  const values = known.length > 0 ? known : [current.pesos];
  return {
    current,
    days,
    lowest: Math.min(...values),
    highest: Math.max(...values),
    change: roundToCents(values.at(-1)! - values[0]!),
  };
}

/** The rate that was paid in an exchange. Null when none of the two currencies is the peso. */
export function paidRate(sent: Money, received: Money): Omit<ExchangeRate, 'date'> | null {
  const [pesos, foreign] = sent.currency === LOCAL_CURRENCY ? [sent, received] : [received, sent];
  if (pesos.currency !== LOCAL_CURRENCY || foreign.currency === LOCAL_CURRENCY || !foreign.amount || !pesos.amount) return null;
  return { currency: foreign.currency, pesos: roundToCents(pesos.amount / foreign.amount) };
}

/** What each unit cost in pesos, on average, in the exchanges written in the app. */
export function averageCost(account: Account, ledger: Ledger): number | null {
  const bought = ledger.transactions.filter(
    ({ toAccountId, currency, receivedAmount }) => toAccountId === account.id && currency === LOCAL_CURRENCY && receivedAmount !== null,
  );
  const received = sum(bought.map((exchange) => exchange.receivedAmount ?? 0));
  return received > 0 ? roundToCents(sum(bought.map((exchange) => exchange.amount)) / received) : null;
}
