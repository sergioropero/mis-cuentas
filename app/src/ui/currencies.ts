import type { Currency } from '../domain/types';

interface CurrencyName {
  title: string;
  one: string;
  many: string;
}

/** The ones with a daily rate. The script asks for the same. */
export const FOREIGN_CURRENCIES = ['USD', 'EUR'] as const;
const NAMES: Record<string, CurrencyName> = {
  COP: { title: 'Peso', one: 'peso', many: 'pesos' },
  USD: { title: 'Dólar', one: 'dólar', many: 'dólares' },
  EUR: { title: 'Euro', one: 'euro', many: 'euros' },
};

export const currencyName = (currency: Currency): CurrencyName => NAMES[currency] ?? { title: currency, one: currency, many: currency };
