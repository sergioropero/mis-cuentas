import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { LoanStatus } from '../../domain/loans';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Button, ButtonLink } from '../../ui/Button';
import { formatWeekday } from '../../ui/format';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { TransactionRow } from '../transactions/TransactionRow';
import { WithLoan } from './WithLoan';

function LoanSummary({ loan, repaid, pending, settled }: LoanStatus) {
  const wasForgiven = settled && loan.amount - repaid >= 1;
  return (
    <div>
      <p>{settled ? 'Saldado' : 'Te debe'}</p>
      <p className={text.bigAmount}>
        <Amount value={pending} />
      </p>
      <p className={text.note}>
        {loan.reason === 'cashExchange' ? 'Faltó de un cambio por efectivo: ' : 'Le prestaste '}
        <Amount value={loan.amount} />
        {wasForgiven && ' y lo diste por cerrado'}
      </p>
      {loan.transactionId && (
        <Link className={text.link} to={paths.transaction(loan.transactionId)}>
          Ver la transferencia
        </Link>
      )}
    </div>
  );
}

function LoanDetail({ status }: { status: LoanStatus }) {
  const { engine } = useLedger();
  const { loan, repayments, settled } = status;
  const close = (closed: boolean) => engine.run({ action: 'closeLoan', id: loan.id, closed });
  return (
    <Screen withTabs={false}>
      <Header title={loan.person} note={`Desde el ${formatWeekday(loan.date).toLowerCase()}`} closeTo={paths.loans} />
      <LoanSummary {...status} />
      <Section title="Lo que te ha pagado">
        {repayments.map((repayment) => (
          <TransactionRow key={repayment.id} transaction={repayment} />
        ))}
        {repayments.length === 0 && <p className={text.note}>Todavía nada.</p>}
      </Section>
      <div className={layout.footer}>
        {!settled && <ButtonLink to={paths.repayLoan(loan.id)}>Anotar un pago</ButtonLink>}
        {!settled && (
          <Button variant="secondary" onClick={() => close(true)}>
            Ya no me debe
          </Button>
        )}
        {loan.closed && (
          <Button variant="secondary" onClick={() => close(false)}>
            Volver a abrir
          </Button>
        )}
      </div>
    </Screen>
  );
}

export const LoanScreen = () => <WithLoan>{(status) => <LoanDetail status={status} />}</WithLoan>;
