import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { cardStatus } from '../../domain/cards';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { dueText } from '../../ui/dueText';
import { formatWeekday } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import css from './PaymentDue.module.css';

/** The card that has to be paid first. */
export function PaymentDue() {
  const { ledger, today } = useLedger();
  const [next] = ledger.accounts
    .filter((account) => account.kind === 'card' && !account.archived)
    .map((card) => ({ card, ...cardStatus(card, ledger, today) }))
    .filter(({ status }) => status === 'pending' || status === 'overdue')
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  if (!next?.statement) return null;
  const { card, amountDue, status, statement, daysLeft } = next;
  return (
    <Link className={css.card} to={paths.account(card.id)}>
      <div className={layout.line}>
        <strong>Paga tu {card.name}</strong>
        <strong>
          <Amount value={amountDue} currency={card.currency} />
        </strong>
      </div>
      <div className={layout.line}>
        <span>
          {status === 'overdue' ? 'Vencía' : 'Vence'} el {formatWeekday(statement.dueDate).toLowerCase()}
        </span>
        <span>{dueText(daysLeft ?? 0)}</span>
      </div>
    </Link>
  );
}
