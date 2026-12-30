import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { overviewOf } from '../../domain/overview';
import type { Account } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Header } from '../../ui/Header';
import { RoundLink } from '../../ui/RoundButton';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import wallet from '../../ui/WalletCard.module.css';
import { AccountCard } from './AccountCard';
import css from './accounts.module.css';

function CardStack({ accounts }: { accounts: Account[] }) {
  return (
    <ul className={wallet.stack}>
      {accounts.map((account) => (
        <li key={account.id}>
          <Link to={paths.account(account.id)}>
            <AccountCard account={account} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ArchivedAccounts({ accounts }: { accounts: Account[] }) {
  const [isOpen, setOpen] = useState(false);
  if (accounts.length === 0) return null;
  const closedLabel = accounts.length === 1 ? '1 cuenta archivada' : `${accounts.length} cuentas archivadas`;
  return (
    <>
      <button type="button" className={`${text.link} ${css.centered}`} onClick={() => setOpen(!isOpen)} aria-expanded={isOpen}>
        {isOpen ? 'Ocultar archivadas' : closedLabel}
      </button>
      {isOpen && <CardStack accounts={accounts} />}
    </>
  );
}

export function AccountsScreen() {
  const { ledger, today } = useLedger();
  const { inAccounts, debt } = overviewOf(ledger, today);
  const sorted = [...ledger.accounts].sort((a, b) => a.order - b.order);
  const active = sorted.filter((account) => !account.archived);
  // Credit cards go in front, with their details in sight.
  const stack = [...active.filter((account) => account.kind !== 'card'), ...active.filter((account) => account.kind === 'card')];
  return (
    <Screen>
      <Header
        title="Cuentas"
        note={
          <>
            Tienes <Amount value={inAccounts} /> y debes <Amount value={debt} />
          </>
        }
      >
        <RoundLink label="Nueva cuenta" to={paths.newAccount}>
          <Plus size={20} aria-hidden />
        </RoundLink>
      </Header>
      {stack.length > 0 ? <CardStack accounts={stack} /> : <p className={text.empty}>Agrega tu primera cuenta para empezar.</p>}
      <ArchivedAccounts accounts={sorted.filter((account) => account.archived)} />
    </Screen>
  );
}
