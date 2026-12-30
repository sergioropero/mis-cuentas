const MS_PER_DAY = 864e5;
const pad = (value: number) => String(value).padStart(2, '0');

export const dayOf = (date: string) => date.slice(0, 10);
export const monthOf = (date: string) => date.slice(0, 7);
export const dayNumberOf = (date: string) => Number(date.slice(8, 10));

function splitMonth(month: string): [year: number, month: number] {
  const [year = 0, monthNumber = 1] = month.split('-').map(Number);
  return [year, monthNumber];
}

export function addMonths(month: string, count: number): string {
  const [year, monthNumber] = splitMonth(month);
  const monthIndex = year * 12 + monthNumber - 1 + count;
  return `${Math.floor(monthIndex / 12)}-${pad((monthIndex % 12) + 1)}`;
}

export function daysInMonth(month: string): number {
  const [year, monthNumber] = splitMonth(month);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

/** A charge on the 31st falls on the last day of shorter months. */
export const dayInMonth = (month: string, day: number) => `${month}-${pad(Math.min(day, daysInMonth(month)))}`;

export const daysBetween = (start: string, end: string) => Math.round((Date.parse(dayOf(end)) - Date.parse(dayOf(start))) / MS_PER_DAY);

export function addDays(date: string, count: number): string {
  const noon = Date.parse(`${dayOf(date)}T12:00:00Z`);
  return new Date(noon + count * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Monday is 0. */
export const weekdayIndex = (date: string) => (new Date(`${dayOf(date)}T00:00:00Z`).getUTCDay() + 6) % 7;
