import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { balanceAdjustments } from '../../domain/balances';
import { cardStatus } from '../../domain/cards';
import { LOCAL_CURRENCY } from '../../domain/money';
import { averageCost, rateOn } from '../../domain/rates';
import { byNewest } from '../../domain/transactions';
import type { Account, AccountKind } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Button } from '../../ui/Button';
import { currencyName } from '../../ui/currencies';
import { formatDay, formatMoney } from '../../ui/format';
import { Header } from '../../ui/Header';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import wallet from '../../ui/WalletCard.module.css';
import { TransactionRow } from '../transactions/TransactionRow';
import { AccountCard } from './AccountCard';
import { KIND_LABELS } from './accountKinds';
import css from './accounts.module.css';
import { PurchaseGoalPanel } from './PurchaseGoalPanel';
import { StatementPanel } from './StatementPanel';
import { WithAccount } from './WithAccount';

const PAGE_SIZE = 30;
const BALANCE_ACTIONS: Record<AccountKind, string> = {
  cash: 'Contar efectivo',
  card: 'Escribir deuda',
  bank: 'Ajustar saldo',
  investment: 'Ajustar saldo',
};

function AccountActions({ account }: { account: Account }) {
  const canMature = account.kind === 'investment' && !account.archived;
  return (
    <div className={css.actions}>
      {canMature ? (
        <Link to={paths.closeInvestment(account.id)}>Ya venció</Link>
      ) : (
        <Link to={paths.writeBalance(account.id)}>{BALANCE_ACTIONS[account.kind]}</Link>
      )}
      <Link to={paths.editAccount(account.id)}>Editar cuenta</Link>
    </div>
  );
}

function CardStatement({ account }: { account: Account }) {
  const { ledger, today } = useLedger();
  const { statement, status } = cardStatus(account, ledger, today);
  return statement && <StatementPanel key={statement.id} statement={statement} status={status} />;
}

/** The difference found the last time the owner wrote the balance. */
function LastAdjustment({ account }: { account: Account }) {
  const { ledger } = useLedger();
  const last = balanceAdjustments(account, ledger).at(-1);
  if (!last || Math.abs(last.difference) < 1) return null;
  const isMissing = last.difference < 0;
  const cashMeaning = isMissing ? '. Cuentan como efectivo sin detalle.' : '.';
  return (
    <p className={text.note}>
      En el último ajuste {isMissing ? 'faltaban' : 'sobraban'} <Amount value={Math.abs(last.difference)} currency={account.currency} />
      {account.kind === 'cash' ? cashMeaning : ' que ningún aviso explica.'}
    </p>
  );
}

/** How much the currency is worth, and what it cost when it was bought. */
function CurrencyDetails({ account }: { account: Account }) {
  const { ledger, today } = useLedger();
  const rate = rateOn(ledger, account.currency, today);
  const cost = averageCost(account, ledger);
  const { one, many } = currencyName(account.currency);
  return (
    <div>
      {rate && (
        <p className={text.note}>
          Un {one} vale {formatMoney(rate.pesos)} al {formatDay(rate.date)}.
        </p>
      )}
      {cost !== null && (
        <p className={text.note}>
          En los cambios que anotaste, cada {one} te costó {formatMoney(cost)}.
        </p>
      )}
      <Link className={text.link} to={paths.exchangeTo(account.id)}>
        Pasar plata a {many}
      </Link>
    </div>
  );
}

function AccountTransactions({ account }: { account: Account }) {
  const { ledger } = useLedger();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const transactions = ledger.transactions
    .filter(({ fromAccountId, toAccountId }) => fromAccountId === account.id || toAccountId === account.id)
    .sort(byNewest);
  return (
    <Section
      title="Movimientos"
      aside={
        <Link className={text.link} to={paths.addTo(account.id)}>
          Agregar
        </Link>
      }
    >
      {transactions.slice(0, limit).map((transaction) => (
        <TransactionRow key={transaction.id} transaction={transaction} viewedFrom={account.id} />
      ))}
      {transactions.length === 0 && <p className={text.empty}>Todavía no hay movimientos.</p>}
      {transactions.length > limit && (
        <Button variant="secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Ver más
        </Button>
      )}
    </Section>
  );
}

function AccountDetail({ account }: { account: Account }) {
  const isCard = account.kind === 'card';
  return (
    <Screen>
      <Header title={KIND_LABELS[account.kind]} closeTo={paths.accounts} />
      <div className={wallet.opened}>
        <AccountCard account={account} />
      </div>
      <AccountActions account={account} />
      {!isCard && account.currency !== LOCAL_CURRENCY && <CurrencyDetails account={account} />}
      {isCard && <CardStatement account={account} />}
      {isCard && <PurchaseGoalPanel card={account} />}
      {account.source && (
        <p className={text.note}>
          {account.source === 'manual' ? 'Los movimientos de esta cuenta los agregas tú.' : `Se llena con ${account.source}.`}
        </p>
      )}
      {!isCard && <LastAdjustment account={account} />}
      <AccountTransactions account={account} />
    </Screen>
  );
}

export const AccountScreen = () => <WithAccount>{(account) => <AccountDetail account={account} />}</WithAccount>;
