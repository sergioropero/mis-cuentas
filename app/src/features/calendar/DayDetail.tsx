import type { CalendarDay, CalendarEvent } from '../../domain/calendar';
import { Amount } from '../../ui/Amount';
import { formatWeekday } from '../../ui/format';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { TransactionRow } from '../transactions/TransactionRow';
import { EventRow } from './EventRow';

/** Income and charged subscriptions already appear as transactions. */
const isShownAsTransaction = (event: CalendarEvent, day: CalendarDay) =>
  event.type === 'income' || (event.type === 'subscription' && day.transactions.some((transaction) => transaction.amount === event.amount));

export function DayDetail({ day, today }: { day: CalendarDay; today: string }) {
  const events = day.events.filter((event) => !isShownAsTransaction(event, day));
  const isEmpty = events.length === 0 && day.transactions.length === 0;
  return (
    <Section
      title={formatWeekday(day.date)}
      aside={
        day.spent > 0 && (
          <span className={text.note}>
            Gastaste <Amount value={day.spent} />
          </span>
        )
      }
      aria-live="polite"
    >
      {events.map((event) => (
        <EventRow key={event.type + event.name} event={event} />
      ))}
      {day.transactions.map((transaction) => (
        <TransactionRow key={transaction.id} transaction={transaction} />
      ))}
      {isEmpty && <p className={text.empty}>{day.date > today ? 'Nada programado.' : 'Sin movimientos.'}</p>}
    </Section>
  );
}
