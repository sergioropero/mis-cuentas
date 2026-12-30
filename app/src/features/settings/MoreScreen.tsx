import { useLedger } from '../../data/LedgerProvider';
import { totalOwedToMe } from '../../domain/loans';
import { rateOn } from '../../domain/rates';
import { subscriptionTotals } from '../../domain/subscriptions';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { currencyName, FOREIGN_CURRENCIES } from '../../ui/currencies';
import { formatMoney, pluralize } from '../../ui/format';
import { Header } from '../../ui/Header';
import { Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';

function CurrenciesRow() {
  const { ledger, today } = useLedger();
  const values = FOREIGN_CURRENCIES.flatMap((currency) => {
    const rate = rateOn(ledger, currency, today);
    return rate ? `${currencyName(currency).title} ${formatMoney(rate.pesos)}` : [];
  });
  return <Row icon="currencies" title="Divisas" detail={values.join(', ') || 'Cuánto valen el dólar y el euro'} to={paths.currencies} />;
}

function PlanningRows() {
  const { ledger, today } = useLedger();
  const { monthly } = subscriptionTotals(ledger, today);
  const owed = totalOwedToMe(ledger);
  const pending = ledger.reviewItems.length;
  return (
    <>
      <Row
        icon="review"
        title="Por revisar"
        detail={
          pending > 0 ? (
            <span className={text.warning}>{pluralize(pending, 'aviso', 'avisos')} sin registrar</span>
          ) : (
            'No hay nada pendiente'
          )
        }
        to={paths.review}
      />
      <Row
        icon="subscription"
        title="Suscripciones"
        detail={monthly > 0 ? 'Cada mes' : 'Lo que se cobra cada mes'}
        value={monthly > 0 ? <Amount value={monthly} /> : undefined}
        to={paths.subscriptions}
      />
      <Row
        icon="loan"
        title="Préstamos"
        detail={owed > 0 ? 'Te deben' : 'Lo que te deben'}
        value={owed > 0 ? <Amount value={owed} /> : undefined}
        to={paths.loans}
      />
    </>
  );
}

export function MoreScreen() {
  const { ledger } = useLedger();
  const cash = ledger.accounts.find((account) => account.kind === 'cash' && !account.archived);
  return (
    <Screen>
      <Header title="Más" />
      <div>
        <PlanningRows />
        <CurrenciesRow />
        {cash && (
          <Row icon="cash" title="Contar efectivo" detail="Compara tus billetes con lo calculado" to={paths.writeBalance(cash.id)} />
        )}
        <Row icon="settings" title="Ajustes" detail="Tema y conexión" to={paths.settings} />
      </div>
    </Screen>
  );
}
