import type { ReactNode } from 'react';
import { useLedger } from '../../data/LedgerProvider';
import { accountBalance } from '../../domain/balances';
import { type CardStatus, cardStatus } from '../../domain/cards';
import type { Account } from '../../domain/types';
import { Amount } from '../../ui/Amount';
import { dueText } from '../../ui/dueText';
import { formatDay } from '../../ui/format';
import { WalletCard } from '../../ui/WalletCard';
import { KIND_LABELS } from './accountKinds';

const kindLabel = (account: Account, estimated = false) => `${KIND_LABELS[account.kind]}${estimated ? ', valor estimado' : ''}`;

function DebtText({ debt, currency }: { debt: number | null; currency: string }): ReactNode {
  if (debt === null) return 'Falta la deuda';
  const prefix = debt < 0 ? 'A favor ' : 'Debes ';
  return (
    <>
      {debt === 0 ? '' : prefix}
      <Amount value={Math.abs(debt)} currency={currency} />
    </>
  );
}

function statementNote({ status, statement, daysLeft }: CardStatus, cutoffDay: number | null): string {
  if (status === 'paid') return 'Extracto pagado';
  if (status === 'overdue') return dueText(daysLeft ?? 0);
  if (statement?.dueDate) return `Vence el ${formatDay(statement.dueDate)}`;
  return cutoffDay ? `Corta el ${cutoffDay}` : '';
}

function CreditCard({ account }: { account: Account }) {
  const { ledger, today } = useLedger();
  const status = cardStatus(account, ledger, today);
  const { color, name, currency, cutoffDay } = account;
  const details = [
    { label: 'Extracto por pagar', value: <Amount value={status.amountDue} currency={currency} /> },
    { label: 'Compras después del corte', value: <Amount value={status.newPurchases} currency={currency} /> },
  ];
  return (
    <WalletCard
      color={color}
      title={name}
      value={<DebtText debt={status.debt} currency={currency} />}
      details={status.statement && status.debt !== null ? details : []}
      footer={kindLabel(account, status.estimated)}
      note={statementNote(status, cutoffDay)}
    />
  );
}

function balanceNote(account: Account, adjustedOn: string | undefined): string {
  if (account.kind === 'investment' && account.maturityDate) return `Vence el ${formatDay(account.maturityDate)}`;
  if (!adjustedOn) return 'Sin saldo inicial';
  return `${account.kind === 'cash' ? 'Contado' : 'Ajustada'} el ${formatDay(adjustedOn)}`;
}

function BalanceCard({ account }: { account: Account }) {
  const { ledger } = useLedger();
  const balance = accountBalance(account, ledger);
  const { color, name, currency, expectedInterest, interestPayout } = account;
  const interest =
    expectedInterest === null
      ? []
      : [
          {
            label: interestPayout === 'monthly' ? 'Intereses cada mes' : 'Intereses al final',
            value: <Amount value={expectedInterest} currency={currency} />,
          },
        ];
  return (
    <WalletCard
      color={color}
      title={name}
      value={balance ? <Amount value={balance.amount} currency={currency} /> : 'Falta el saldo'}
      details={interest}
      footer={kindLabel(account, balance?.estimated)}
      note={balanceNote(account, balance?.adjustedOn)}
    />
  );
}

export function AccountCard({ account }: { account: Account }) {
  return account.kind === 'card' ? <CreditCard account={account} /> : <BalanceCard account={account} />;
}
