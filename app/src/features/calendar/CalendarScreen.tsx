import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLedger } from '../../data/LedgerProvider';
import { type CalendarMonth, calendarMonth } from '../../domain/calendar';
import { addMonths, dayOf, monthOf } from '../../domain/dates';
import { Amount } from '../../ui/Amount';
import { formatMonth } from '../../ui/format';
import { Header } from '../../ui/Header';
import { RoundButton } from '../../ui/RoundButton';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import { DayDetail } from './DayDetail';
import { EventRow } from './EventRow';
import { Legend, MonthGrid } from './MonthGrid';

const UPCOMING_COUNT = 4;

function MonthNote({ calendar, currentMonth }: { calendar: CalendarMonth; currentMonth: string }) {
  if (calendar.month > currentMonth) return 'Lo que viene';
  return (
    <>
      {calendar.month === currentMonth ? 'Llevas' : 'Fueron'} <Amount value={calendar.spent} /> en gastos
    </>
  );
}

export function CalendarScreen() {
  const { ledger, today: now } = useLedger();
  const today = dayOf(now);
  const currentMonth = monthOf(today);
  const [selected, setSelected] = useState(today);
  const month = monthOf(selected);
  const calendar = useMemo(() => calendarMonth(ledger, month, now), [ledger, month, now]);
  const nextMonth = useMemo(() => calendarMonth(ledger, addMonths(month, 1), now), [ledger, month, now]);
  const moveMonth = (count: number) => {
    const target = addMonths(month, count);
    setSelected(target === currentMonth ? today : `${target}-01`);
  };

  const selectedDay = calendar.days.find((day) => day.date === selected);
  const upcoming =
    month < currentMonth
      ? []
      : [...calendar.days, ...nextMonth.days]
          .filter((day) => day.date > selected && day.date > today)
          .flatMap((day) => day.events)
          .slice(0, UPCOMING_COUNT);
  const isThisYear = month.slice(0, 4) === today.slice(0, 4);
  return (
    <Screen>
      <Header
        title={isThisYear ? formatMonth(month) : `${formatMonth(month)} ${month.slice(0, 4)}`}
        note={<MonthNote calendar={calendar} currentMonth={currentMonth} />}
      >
        <RoundButton label="Mes anterior" onClick={() => moveMonth(-1)}>
          <ChevronLeft size={20} aria-hidden />
        </RoundButton>
        <RoundButton label="Mes siguiente" onClick={() => moveMonth(1)}>
          <ChevronRight size={20} aria-hidden />
        </RoundButton>
      </Header>
      <MonthGrid calendar={calendar} today={today} selected={selected} onSelect={setSelected} />
      <Legend calendar={calendar} />
      {selectedDay && <DayDetail day={selectedDay} today={today} />}
      {upcoming.length > 0 && (
        <Section title="Lo que viene">
          {upcoming.map((event) => (
            <EventRow key={event.type + event.name + event.date} event={event} showsDate />
          ))}
        </Section>
      )}
    </Screen>
  );
}
