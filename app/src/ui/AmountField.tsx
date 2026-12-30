import { type ReactNode, useState } from 'react';
import { LOCAL_CURRENCY } from '../domain/money';
import { amountOf, cleanAmount, textOf, withSeparators } from './amountText';
import css from './fields.module.css';
import { currencySymbol } from './format';

interface AmountFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Pesos are written without cents. */
  currency?: string;
}

type AmountInputProps = Omit<AmountFieldProps, 'label'> & { autoFocus?: boolean; 'aria-label'?: string };

/** Shows thousands separators while the owner types. */
function AmountInput({ value, onChange, currency = LOCAL_CURRENCY, ...input }: AmountInputProps) {
  const hasCents = currency !== LOCAL_CURRENCY;
  // "12," and "12" are the same number, so what was typed has to be kept too.
  const [typed, setTyped] = useState('');
  const shown = hasCents && amountOf(typed) === value ? typed : textOf(value, hasCents);
  const change = (text: string) => {
    const clean = cleanAmount(text, hasCents);
    setTyped(clean);
    onChange(amountOf(clean));
  };
  return (
    <input
      {...input}
      inputMode={hasCents ? 'decimal' : 'numeric'}
      autoComplete="off"
      placeholder="0"
      value={withSeparators(shown)}
      onChange={(event) => change(event.target.value)}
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
export function BigAmountField({ label, currency = LOCAL_CURRENCY, ...input }: AmountFieldProps): ReactNode {
  return (
    <div className={css.bigAmount}>
      <span aria-hidden>{currencySymbol(currency)}</span>
      <AmountInput {...input} currency={currency} aria-label={label} autoFocus />
    </div>
  );
}
