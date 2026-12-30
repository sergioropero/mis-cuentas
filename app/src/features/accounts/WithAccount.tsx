import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { Account } from '../../domain/types';
import { paths } from '../../paths';
import { Header } from '../../ui/Header';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';

/** Finds the account of the current address, which may have disappeared from the sheet. */
export function WithAccount({ children }: { children: (account: Account) => ReactNode }) {
  const { id } = useParams();
  const { ledger } = useLedger();
  const account = ledger.accounts.find((candidate) => candidate.id === id);
  if (account) return children(account);
  return (
    <Screen>
      <Header title="Cuenta" backTo={paths.accounts} />
      <p className={text.empty}>Esta cuenta ya no está.</p>
    </Screen>
  );
}
