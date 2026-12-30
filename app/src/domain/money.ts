export const LOCAL_CURRENCY = 'COP';

/** Rounds to cents. `|| 0` avoids returning -0. */
export const roundToCents = (value: number) => Math.round(value * 100) / 100 || 0;

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Amount in pesos, or null when the exchange rate is missing. */
export function toPesos(amount: number, currency: string, usdRate: number): number | null {
  if (currency === LOCAL_CURRENCY) return amount;
  return currency === 'USD' && usdRate > 0 ? roundToCents(amount * usdRate) : null;
}
