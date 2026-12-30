import { Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { byNewest } from '../../domain/transactions';
import { paths } from '../../paths';
import { AddButton } from '../../ui/AddButton';
import { formatWeekday } from '../../ui/format';
import { usePreferences } from '../../ui/PreferencesProvider';
import { RoundButton } from '../../ui/RoundButton';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { TransactionRow } from '../transactions/TransactionRow';
import { AvailableSummary } from './AvailableSummary';
import { ConnectionStatus } from './ConnectionStatus';
import css from './HomeScreen.module.css';
import { MonthSummary } from './MonthSummary';
import { PaymentDue } from './PaymentDue';
import { PurchaseGoalReminder } from './PurchaseGoalReminder';
import { SuggestionCard } from './SuggestionCard';

const RECENT_COUNT = 5;

function HideAmountsButton() {
  const { amountsHidden, change } = usePreferences();
  const EyeIcon = amountsHidden ? EyeOff : Eye;
  return (
    <RoundButton label={amountsHidden ? 'Mostrar cifras' : 'Ocultar cifras'} onClick={() => change({ amountsHidden: !amountsHidden })}>
      <EyeIcon size={20} aria-hidden />
    </RoundButton>
  );
}

export function HomeScreen() {
  const { ledger, today } = useLedger();
  const recent = [...ledger.transactions].sort(byNewest).slice(0, RECENT_COUNT);
  return (
    <Screen>
      <header className={css.header}>
        <div>
          <p className={css.date}>{formatWeekday(today)}</p>
          <ConnectionStatus />
        </div>
        <div className={css.actions}>
          <HideAmountsButton />
          <AddButton />
        </div>
      </header>
      <AvailableSummary />
      <PaymentDue />
      <PurchaseGoalReminder />
      <MonthSummary />
      <SuggestionCard />
      <Section
        title="Últimos movimientos"
        aside={
          recent.length > 0 && (
            <Link className={text.link} to={paths.transactions}>
              Ver todos
            </Link>
          )
        }
      >
        {recent.map((transaction) => (
          <TransactionRow key={transaction.id} transaction={transaction} />
        ))}
        {recent.length === 0 && (
          <p className={text.empty}>Todavía no hay movimientos. Aparecerán cuando tu banco avise uno, o agrégalo tú.</p>
        )}
      </Section>
    </Screen>
  );
}
