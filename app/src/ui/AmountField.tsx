import type { ReactNode } from 'react';
import { LOCAL_CURRENCY } from '../domain/money';
import css from './fields.module.css';
import { currencySymbol, formatThousands } from './format';

const MAX_DIGITS = 12;
const keepDigits = (text: string) =>
  text
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_DIGITS);
const toNumber = (text: string) => (text === '' ? null : Number(text));

interface AmountFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}

/** Shows thousands separators while the owner types. */
function AmountInput({ value, onChange, ...input }: Omit<AmountFieldProps, 'label'> & { autoFocus?: boolean; 'aria-label'?: string }) {
  return (
    <input
      {...input}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      value={value === null ? '' : formatThousands(value)}
      onChange={(event) => onChange(toNumber(keepDigits(event.target.value)))}
    />
  );
}

export function AmountField({ label, ...input }: AmountFieldProps): ReactNode {
  return (
    <label className={css.field}>
      <span>{label}</span>
      <AmountInput {...input} />
    </label>
  );
}

/** The main figure of a screen. */
export function BigAmountField({ label, currency = LOCAL_CURRENCY, ...input }: AmountFieldProps & { currency?: string }): ReactNode {
  return (
    <div className={css.bigAmount}>
      <span aria-hidden>{currencySymbol(currency)}</span>
      <AmountInput {...input} aria-label={label} autoFocus />
    </div>
  );
}
