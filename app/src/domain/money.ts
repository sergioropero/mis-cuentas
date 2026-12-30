export const LOCAL_CURRENCY = 'COP';

/** Rounds to cents. `|| 0` avoids returning -0. */
export const roundToCents = (value: number) => Math.round(value * 100) / 100 || 0;

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
