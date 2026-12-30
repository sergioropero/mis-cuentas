import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { goalProgress } from '../../domain/purchaseGoal';
import { paths } from '../../paths';
import { formatDay, pluralize } from '../../ui/format';
import text from '../../ui/text.module.css';
import css from './SuggestionCard.module.css';

const REMINDER_DAYS = 7;

/** Appears in the last days, while there is still time to reach the goal of a card. */
export function PurchaseGoalReminder() {
  const { ledger, today } = useLedger();
  const cards = ledger.accounts.filter(({ kind, archived }) => kind === 'card' && !archived);
  return cards.map((card) => {
    const progress = goalProgress(card, ledger, today);
    if (!progress || progress.missing === 0 || progress.daysLeft > REMINDER_DAYS) return null;
    const { missing, purchases, goal, endsOn } = progress;
    return (
      <div key={card.id} className={css.card}>
        <div>
          <p className={css.title}>
            {missing === 1 ? 'Falta' : 'Faltan'} {pluralize(missing, 'compra', 'compras')} con {card.name}
          </p>
          <p className={text.note}>
            Llevas {purchases} de {goal}, hasta el {formatDay(endsOn)}
          </p>
        </div>
        <Link className={text.link} to={paths.account(card.id)}>
          Ver
        </Link>
      </div>
    );
  });
}
