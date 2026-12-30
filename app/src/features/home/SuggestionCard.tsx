import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { type Suggestion, suggestionsFor } from '../../domain/suggestions';
import { paths } from '../../paths';
import { formatDay, pluralize } from '../../ui/format';
import text from '../../ui/text.module.css';
import { isCashCountPostponed } from '../accounts/cashCountReminder';
import css from './SuggestionCard.module.css';

interface SuggestionContent {
  title: string;
  note: string;
  action: string;
  to: string;
}

/** Null for what does not have to be asked now. */
function contentOf(suggestion: Suggestion, today: string): SuggestionContent | null {
  switch (suggestion.type) {
    case 'investmentMatured':
      return {
        title: `Venció ${suggestion.account.name}`,
        note: `El ${formatDay(suggestion.account.maturityDate)}`,
        action: '¿Cuánto entró?',
        to: paths.closeInvestment(suggestion.account.id),
      };
    case 'identifyPerson':
      return {
        title: `¿Quién es ${suggestion.name}?`,
        note: `Le transferiste ${suggestion.transactions.length} veces`,
        action: 'Clasificar',
        to: paths.identifyCounterparty(suggestion.transactions[0]!.id),
      };
    case 'countCash':
      if (suggestion.daysSinceCount === null || isCashCountPostponed(today)) return null;
      return {
        title: '¿Cuánto efectivo tienes?',
        note: `Último conteo hace ${pluralize(suggestion.daysSinceCount, 'día', 'días')}`,
        action: 'Contar',
        to: paths.writeBalance(suggestion.account.id),
      };
    case 'loanRepayment':
      return {
        title: `¿${suggestion.loan.person} te pagó?`,
        note: `Te transfirió el ${formatDay(suggestion.transaction.date)}`,
        action: 'Revisar',
        to: paths.confirmRepayment(suggestion.transaction.id, suggestion.loan.id),
      };
    case 'subscription':
      return {
        title: `¿${suggestion.candidate.name} es una suscripción?`,
        note: 'Se cobró dos meses seguidos',
        action: 'Responder',
        to: paths.subscriptions,
      };
  }
}

/** Shows only the most urgent suggestion. */
export function SuggestionCard() {
  const { ledger, today } = useLedger();
  const content = suggestionsFor(ledger, today)
    .map((suggestion) => contentOf(suggestion, today))
    .find((candidate) => candidate !== null);
  if (!content) return null;
  return (
    <div className={css.card}>
      <div>
        <p className={css.title}>{content.title}</p>
        <p className={text.note}>{content.note}</p>
      </div>
      <Link className={text.link} to={content.to}>
        {content.action}
      </Link>
    </div>
  );
}
