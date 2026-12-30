import type { CalendarEvent } from '../../domain/calendar';
import { Amount } from '../../ui/Amount';
import { formatWeekday } from '../../ui/format';
import { Row } from '../../ui/Row';
import { EVENT_STYLES } from './calendarEvents';

export function EventRow({ event, showsDate = false }: { event: CalendarEvent; showsDate?: boolean }) {
  const { rowIcon, title, label } = EVENT_STYLES[event.type];
  return (
    <Row
      icon={rowIcon}
      title={title(event.name)}
      detail={showsDate ? formatWeekday(event.date) : label}
      value={event.amount ? <Amount value={event.amount} currency={event.currency} /> : undefined}
    />
  );
}
