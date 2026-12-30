import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { type Overview, overviewOf } from '../../domain/overview';
import { type AccountMoney, type Pocket, pocketOf } from '../../domain/pocket';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { accountColorStyle } from '../../ui/accountColors';
import { pluralize } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';
import css from './AvailableSummary.module.css';

const VISIBLE_ACCOUNTS = 3;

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
        <Link to={paths.accounts} className={`${text.note} ${text.warning} ${css.warning}`}>
          Falta el saldo de {missing.length === 1 ? missing[0]!.name : `${missing.length} cuentas`}
        </Link>
      )}
      {unconverted > 0 && (
        <p className={`${text.note} ${text.warning} ${css.warning}`}>
          {pluralize(unconverted, 'compra', 'compras')} sin sumar: falta la tasa de su moneda.{' '}
          <Link to={paths.currencies}>Ver divisas</Link>
        </p>
      )}
    </>
  );
}

function PocketCard({ entry: { account, amount } }: { entry: AccountMoney }) {
  return (
    <li>
      <Link className={css.card} style={accountColorStyle(account.color)} to={paths.account(account.id)}>
        <span>{account.name}</span>
        <span>
          <Amount value={amount} />
        </span>
      </Link>
    </li>
  );
}

/** The mouth and the seam of the app icon. */
const PocketMouth = () => (
  <svg className={css.mouth} viewBox="0 0 345 40" preserveAspectRatio="none" aria-hidden>
    <path className={css.fabric} d="M0 0Q172.5 34 345 0V40H0Z" />
    <path className={css.seam} d="M8 13Q172.5 45 337 13" />
  </svg>
);

function PocketNotes({ overview: { debt, invested, otherCurrencies }, others }: { overview: Overview; others: Pocket['others'] }) {
  return (
    <div className={css.notes}>
      {others.count > 0 && (
        <p>
          Incluye <Amount value={others.amount} /> en {pluralize(others.count, 'cuenta más', 'cuentas más')}
        </p>
      )}
      {debt > 0 && (
        <p>
          Ya sin los <Amount value={debt} /> que debes
        </p>
      )}
      {invested > 0 && (
        <p>
          <Amount value={invested} /> invertidos, aparte
        </p>
      )}
      {otherCurrencies
        .filter(({ amount }) => amount !== 0)
        .map(({ currency, amount, pesos }) => (
          <p key={currency}>
            <Amount value={amount} currency={currency} /> aparte
            {pesos !== null && (
              <>
                , unos <Amount value={pesos} />
              </>
            )}
          </p>
        ))}
    </div>
  );
}

export function AvailableSummary() {
  const { ledger, today } = useLedger();
  const overview = overviewOf(ledger, today);
  const { available, inAccounts, debt, accountsWithoutBalance } = overview;
  if (inAccounts === 0 && debt === 0 && accountsWithoutBalance.length > 0) return <FirstBalances />;
  const { largest, others } = pocketOf(ledger, VISIBLE_ACCOUNTS);
  return (
    <section aria-label="Disponible">
      {/* The largest one is the closest to the pocket. */}
      <ul className={css.cards}>
        {largest.toReversed().map((entry) => (
          <PocketCard key={entry.account.id} entry={entry} />
        ))}
      </ul>
      <div className={css.pocket}>
        <PocketMouth />
        <div className={css.content}>
          <p>Te quedan</p>
          <p className={text.bigAmount}>
            <Amount value={available} />
          </p>
          <PocketNotes overview={overview} others={others} />
        </div>
      </div>
      <Warnings overview={overview} />
    </section>
  );
}
