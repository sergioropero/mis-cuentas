import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { type LoanStatus, loanStatuses } from '../../domain/loans';
import { paths } from '../../paths';
import { Header } from '../../ui/Header';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';

/** Finds the loan of the address. */
export function WithLoan({ children }: { children: (status: LoanStatus) => ReactNode }) {
  const { id } = useParams();
  const { ledger } = useLedger();
  const status = loanStatuses(ledger).find(({ loan }) => loan.id === id);
  if (status) return children(status);
  return (
    <Screen>
      <Header title="Préstamo" backTo={paths.loans} />
      <p className={text.empty}>Este préstamo ya no está.</p>
    </Screen>
  );
}
