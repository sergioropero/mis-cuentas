import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { AppLedger } from '../../data/ledgerSchema';
import { loanStatuses } from '../../domain/loans';
import { hasNamedCounterparty, isAccepted, isOutgoing, isPurchase } from '../../domain/transactions';
import type { Transaction } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Button } from '../../ui/Button';
import { formatWeekday } from '../../ui/format';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import { useGoBack } from '../../ui/useGoBack';
import { ClassificationFields } from './ClassificationFields';
import { type Classification, initialClassification, isComplete, toCommand } from './classification';
import { DeleteTransactionButton } from './DeleteTransactionButton';
import { aliasOf } from './describeTransaction';

/** Why a transaction cannot be classified, or null when it can. */
function fixedReason(transaction: Transaction, ledger: AppLedger): string | null {
  if (!isAccepted(transaction)) return 'El banco rechazó este pago, así que no suma en tus gastos.';
  if (transaction.type === 'withdrawal') return 'Es un retiro: pasó de tu cuenta a Efectivo.';
  const loan = loanStatuses(ledger).find((status) => status.loan.transactionId === transaction.id);
  return loan && loan.repayments.length > 0 ? `Es un préstamo a ${loan.loan.person}, y ya te devolvió una parte.` : null;
}

/** The loan behind the transaction, or the way to follow a charge as a subscription. */
function RelatedLink({ transaction }: { transaction: Transaction }) {
  const { ledger } = useLedger();
  const loan = ledger.loans.find(({ id, transactionId }) => transactionId === transaction.id || id === transaction.loanId);
  if (loan)
    return (
      <Link className={text.link} to={paths.loan(loan.id)}>
        Ver el préstamo
      </Link>
    );
  const isKnown = ledger.subscriptions.some(({ key, status }) => key === transaction.key && status === 'active');
  if (isKnown || !isPurchase(transaction) || !hasNamedCounterparty(transaction)) return null;
  return (
    <Link className={text.link} to={paths.subscribeTo(transaction.id)}>
      Es una suscripción
    </Link>
  );
}

function TransactionEditor({ transaction }: { transaction: Transaction }) {
  const { ledger, engine } = useLedger();
  const [params] = useSearchParams();
  const goBack = useGoBack(paths.transactions);
  const [classification, setClassification] = useState(() =>
    initialClassification(transaction, ledger, { identifies: params.has('remember'), repays: params.get('repays') ?? '' }),
  );
  const change = (changes: Partial<Classification>) => setClassification((current) => ({ ...current, ...changes }));
  const save = () => {
    engine.run(toCommand(transaction, ledger, classification));
    goBack();
  };

  const { counterparty, date, amount, currency, accountId, id } = transaction;
  const alias = aliasOf(transaction, ledger);
  const accountName = ledger.accounts.find((account) => account.id === accountId)?.name ?? accountId;
  const reason = fixedReason(transaction, ledger);
  return (
    <Screen withTabs={false}>
      <Header
        title={alias || counterparty || 'Movimiento'}
        note={`${formatWeekday(date)}, ${date.slice(11)}`}
        closeTo={paths.transactions}
      />
      <div>
        <p className={text.bigAmount}>
          <Amount value={isOutgoing(transaction) ? -amount : amount} currency={currency} />
        </p>
        <p className={text.note}>
          {accountName}
          {alias && alias !== counterparty && `. El banco dice ${counterparty}`}
        </p>
        <RelatedLink transaction={transaction} />
      </div>
      {reason ? <p>{reason}</p> : <ClassificationFields transaction={transaction} value={classification} onChange={change} />}
      <div className={layout.footer}>
        {!reason && (
          <Button onClick={save} disabled={!isComplete(classification, transaction, ledger)}>
            Guardar
          </Button>
        )}
        {id.startsWith('manual-') && <DeleteTransactionButton id={id} />}
      </div>
    </Screen>
  );
}

export function TransactionScreen() {
  const { id } = useParams();
  const { ledger } = useLedger();
  const transaction = ledger.transactions.find((candidate) => candidate.id === id);
  if (transaction) return <TransactionEditor key={transaction.id} transaction={transaction} />;
  return (
    <Screen>
      <Header title="Movimiento" backTo={paths.transactions} />
      <p className={text.empty}>Este movimiento ya no está.</p>
    </Screen>
  );
}
