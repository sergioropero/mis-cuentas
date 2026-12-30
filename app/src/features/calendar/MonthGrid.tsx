import type { CalendarDay, CalendarMonth } from '../../domain/calendar';
import { dayNumberOf } from '../../domain/dates';
import { formatCompact, formatWeekday } from '../../ui/format';
import { usePreferences } from '../../ui/PreferencesProvider';
import css from './calendar.module.css';
import { distinctStyles } from './calendarEvents';

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MAX_MARKERS = 3;

interface DayCellProps {
  day: CalendarDay;
  today: string;
  isSelected: boolean;
  onSelect: (date: string) => void;
  /** Blank cells before the first day of the month. */
  leadingBlanks: number;
}

function DayCell({ day: { date, spent, events }, today, isSelected, onSelect, leadingBlanks }: DayCellProps) {
  const { amountsHidden } = usePreferences();
  const styles = distinctStyles(events.map((event) => event.type));
  const isFirst = dayNumberOf(date) === 1;
  const classes = [css.day, date > today && css.future, date === today && css.today, isSelected && css.selected].filter(Boolean).join(' ');
  const description = [
    formatWeekday(date),
    spent > 0 && !amountsHidden && `gastaste ${formatCompact(spent)}`,
    ...styles.map((style) => style.label.toLowerCase()),
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      className={classes}
      {...(isFirst ? { style: { gridColumnStart: leadingBlanks + 1 } } : {})}
      aria-pressed={isSelected}
      aria-label={description}
      onClick={() => onSelect(date)}
    >
      <span>{dayNumberOf(date)}</span>
      {spent > 0 && <small>{amountsHidden ? '••' : formatCompact(spent)}</small>}
      <span className={css.markers}>
        {styles.slice(0, MAX_MARKERS).map(({ label, marker: Marker, tone }) => (
          <Marker key={label} size={13} className={css[tone]} aria-hidden />
        ))}
      </span>
    </button>
  );
}

export function MonthGrid({
  calendar,
  today,
  selected,
  onSelect,
}: {
  calendar: CalendarMonth;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  return (
    <section aria-label="Días del mes">
      <div className={css.weekdays} aria-hidden>
        {WEEKDAYS.map((name) => (
          <span key={name}>{name[0]}</span>
        ))}
      </div>
      <div className={css.month}>
        {calendar.days.map((day) => (
          <DayCell
            key={day.date}
            day={day}
            today={today}
            isSelected={day.date === selected}
            onSelect={onSelect}
            leadingBlanks={calendar.leadingBlanks}
          />
        ))}
      </div>
    </section>
  );
}

export function Legend({ calendar }: { calendar: CalendarMonth }) {
  const styles = distinctStyles(calendar.days.flatMap((day) => day.events.map((event) => event.type)));
  if (styles.length === 0) return null;
  return (
    <ul className={css.legend} aria-hidden>
      {styles.map(({ label, marker: Marker, tone }) => (
        <li key={label}>
          <Marker size={14} className={css[tone]} />
          {label}
        </li>
      ))}
    </ul>
  );
}
