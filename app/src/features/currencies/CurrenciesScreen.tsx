import { useLedger } from '../../data/LedgerProvider';
import { overviewOf } from '../../domain/overview';
import { weekTrend } from '../../domain/rates';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { FOREIGN_CURRENCIES } from '../../ui/currencies';
import { Header } from '../../ui/Header';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { CurrencyRate } from './CurrencyRate';

function Holdings() {
  const { ledger, today } = useLedger();
  const holdings = overviewOf(ledger, today).otherCurrencies.filter(({ amount }) => amount !== 0);
  if (holdings.length === 0) return null;
  return (
    <Section title="Lo que tienes">
      {holdings.map(({ currency, amount, pesos }) => (
        <p key={currency}>
          <Amount value={amount} currency={currency} />
          {pesos !== null && (
            <>
              , unos <Amount value={pesos} />
            </>
          )}
        </p>
      ))}
    </Section>
  );
}

export function CurrenciesScreen() {
  const { ledger, today } = useLedger();
  const trends = FOREIGN_CURRENCIES.flatMap((currency) => {
    const trend = weekTrend(ledger, currency, today);
    return trend ? [{ currency, trend }] : [];
  });
  return (
    <Screen>
      <Header title="Divisas" backTo={paths.more} />
      {trends.map(({ currency, trend }) => (
        <CurrencyRate key={currency} currency={currency} trend={trend} />
      ))}
      {trends.length === 0 && <p className={text.empty}>Todavía no hay tasas. Llegan solas cuando la app se actualiza.</p>}
      <Holdings />
      {trends.length > 0 && (
        <p className={text.note}>
          Son tasas de referencia de Google y se actualizan solas. Tu banco puede darte otra cuando cambies plata.
        </p>
      )}
    </Screen>
  );
}
