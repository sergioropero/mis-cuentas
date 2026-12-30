import { LOCAL_CURRENCY } from '../domain/money';
import { formatMoney } from './format';
import { usePreferences } from './PreferencesProvider';

interface AmountProps {
  value: number;
  currency?: string;
  /** Adds "+" to positive values. */
  signed?: boolean;
}

/** Every figure goes through here, so hiding amounts cannot miss one. */
export function Amount({ value, currency = LOCAL_CURRENCY, signed = false }: AmountProps) {
  const { amountsHidden } = usePreferences();
  if (amountsHidden)
    return (
      <>
        <span aria-hidden>$ ••••</span>
        <span className="visually-hidden">Cifra oculta</span>
      </>
    );
  return `${signed && value > 0 ? '+' : ''}${formatMoney(value, currency)}`;
}
