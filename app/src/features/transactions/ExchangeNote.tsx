import { useLedger } from '../../data/LedgerProvider';
import { type Money, paidRate, rateOn } from '../../domain/rates';
import { currencyName } from '../../ui/currencies';
import { formatMoney } from '../../ui/format';
import text from '../../ui/text.module.css';

/** Compares the rate that was paid with the reference one of that day. */
export function ExchangeNote({ sent, received, date }: { sent: Money; received: Money; date: string }) {
  const { ledger } = useLedger();
  const paid = paidRate(sent, received);
  if (!paid) return <p className={text.note}>Es un movimiento entre tus cuentas: no cuenta como gasto ni como ingreso.</p>;
  const reference = rateOn(ledger, paid.currency, date);
  return (
    <p className={text.note}>
      Cada {currencyName(paid.currency).one} a {formatMoney(paid.pesos)}.
      {reference && ` La tasa de referencia era ${formatMoney(reference.pesos)}.`}
    </p>
  );
}
