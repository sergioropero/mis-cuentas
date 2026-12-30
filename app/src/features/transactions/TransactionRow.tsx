import { useLedger } from '../../data/LedgerProvider';
import type { Transaction } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Row } from '../../ui/Row';
import { describeTransaction } from './describeTransaction';

export function TransactionRow({ transaction, viewedFrom }: { transaction: Transaction; viewedFrom?: string }) {
  const { ledger, state } = useLedger();
  const { icon, title, detail, sign, tone } = describeTransaction(transaction, ledger, viewedFrom);
  const isPending = state.queue.some(({ command }) => 'id' in command && command.id === transaction.id);
  return (
    <Row
      to={paths.transaction(transaction.id)}
      icon={icon}
      title={title}
      tone={tone}
      detail={isPending ? `${detail}, pendiente` : detail}
      value={<Amount value={(sign || 1) * transaction.amount} currency={transaction.currency} signed={sign > 0} />}
    />
  );
}
