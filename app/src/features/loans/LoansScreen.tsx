import { Plus } from 'lucide-react';
import { useLedger } from '../../data/LedgerProvider';
import { type LoanStatus, loanStatuses, totalOwedToMe } from '../../domain/loans';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { formatDay } from '../../ui/format';
import { Header } from '../../ui/Header';
import { RoundLink } from '../../ui/RoundButton';
import { Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';

function LoanRow({ status: { loan, repaid, pending, settled } }: { status: LoanStatus }) {
  const hasPartial = !settled && repaid > 0;
  return (
    <Row
      icon={loan.reason === 'cashExchange' ? 'cash' : 'loan'}
      title={loan.person}
      detail={
        hasPartial ? (
          <>
            Te pagó <Amount value={repaid} /> de <Amount value={loan.amount} />
          </>
        ) : (
          `Desde el ${formatDay(loan.date)}`
        )
      }
      value={<Amount value={settled ? loan.amount : pending} />}
      tone={settled ? 'neutral' : 'normal'}
      to={paths.loan(loan.id)}
    />
  );
}

export function LoansScreen() {
  const { ledger } = useLedger();
  const statuses = loanStatuses(ledger);
  const open = statuses.filter((status) => !status.settled);
  const settled = statuses.filter((status) => status.settled).reverse();
  return (
    <Screen>
      <Header title="Préstamos" backTo={paths.more}>
        <RoundLink label="Agregar préstamo" to={paths.newLoan} primary>
          <Plus size={22} aria-hidden />
        </RoundLink>
      </Header>
      <div>
        <p>Te deben</p>
        <p className={text.bigAmount}>
          <Amount value={totalOwedToMe(ledger)} />
        </p>
        <p className={text.note}>No suma en lo que te queda hasta que te lo devuelvan.</p>
      </div>
      {open.length > 0 && (
        <Section title="Por cobrar">
          {open.map((status) => (
            <LoanRow key={status.loan.id} status={status} />
          ))}
        </Section>
      )}
      {statuses.length === 0 && (
        <p className={text.note}>
          Si prestaste con una transferencia, ábrela en Movimientos y elige “Préstamo”. Si fue en billetes, agrégalo aquí.
        </p>
      )}
      {settled.length > 0 && (
        <Section title="Saldados">
          {settled.map((status) => (
            <LoanRow key={status.loan.id} status={status} />
          ))}
        </Section>
      )}
    </Screen>
  );
}
