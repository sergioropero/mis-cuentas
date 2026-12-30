import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { type Overview, overviewOf } from '../../domain/overview';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { pluralize } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';
import css from './AvailableSummary.module.css';

function FirstBalances() {
  return (
    <section className={layout.panel}>
      <h2>Escribe lo que tienes hoy</h2>
      <p className={text.note}>Los bancos avisan movimientos, no saldos. Con el saldo de cada cuenta, la app calcula cuánto te queda.</p>
      <Link className={text.link} to={paths.accounts}>
        Ir a Cuentas
      </Link>
    </section>
  );
}

/** What the total leaves out, so the figure can be trusted. */
function Warnings({ overview: { accountsWithoutBalance: missing, unconverted } }: { overview: Overview }) {
  return (
    <>
      {missing.length > 0 && (
        <Link to={paths.accounts} className={`${text.note} ${text.warning}`}>
          Falta el saldo de {missing.length === 1 ? missing[0]!.name : `${missing.length} cuentas`}
        </Link>
      )}
      {unconverted > 0 && (
        <p className={`${text.note} ${text.warning} ${css.note}`}>
          {pluralize(unconverted, 'compra', 'compras')} en otra moneda sin sumar. <Link to={paths.settings}>Escribe la tasa</Link>
        </p>
      )}
    </>
  );
}

export function AvailableSummary() {
  const { ledger, today } = useLedger();
  const overview = overviewOf(ledger, today);
  const { available, inAccounts, debt, invested, accountsWithoutBalance } = overview;
  if (inAccounts === 0 && debt === 0 && accountsWithoutBalance.length > 0) return <FirstBalances />;
  return (
    <section aria-label="Disponible">
      <p>Te quedan</p>
      <p className={text.bigAmount}>
        <Amount value={available} />
      </p>
      {inAccounts > 0 && debt > 0 && (
        <div className={css.split} aria-hidden>
          <i style={{ flex: Math.max(0, available) }} />
          <i style={{ flex: Math.min(debt, inAccounts) }} />
        </div>
      )}
      <div className={`${layout.line} ${text.note}`}>
        <span>
          <Amount value={inAccounts} /> en tus cuentas
        </span>
        {debt > 0 && (
          <span className={text.debt}>
            Debes <Amount value={debt} />
          </span>
        )}
      </div>
      {invested > 0 && (
        <p className={text.note}>
          <Amount value={invested} /> invertidos, aparte
        </p>
      )}
      <Warnings overview={overview} />
    </section>
  );
}
