import { ArrowDownLeft, CreditCard, type LucideIcon, Repeat, Scissors, TrendingUp } from 'lucide-react';
import type { CalendarEventType } from '../../domain/calendar';

interface EventStyle {
  /** Several event types can share one entry in the legend. */
  label: string;
  marker: LucideIcon;
  tone: 'income' | 'payment' | 'cutoff' | 'subscription' | 'investment';
  rowIcon: string;
  title: (name: string) => string;
}
const INVESTMENT = { label: 'Inversión', marker: TrendingUp, tone: 'investment', rowIcon: 'investment' } as const;

export const EVENT_STYLES: Record<CalendarEventType, EventStyle> = {
  income: { label: 'Ingreso', marker: ArrowDownLeft, tone: 'income', rowIcon: 'income', title: (name) => name },
  cardPayment: { label: 'Pago', marker: CreditCard, tone: 'payment', rowIcon: 'card', title: (name) => `Pagar ${name}` },
  cardCutoff: { label: 'Corte', marker: Scissors, tone: 'cutoff', rowIcon: 'cutoff', title: (name) => `Corte de ${name}` },
  subscription: { label: 'Suscripción', marker: Repeat, tone: 'subscription', rowIcon: 'subscription', title: (name) => name },
  investmentInterest: { ...INVESTMENT, title: (name) => `Intereses ${name}` },
  investmentMaturity: { ...INVESTMENT, title: (name) => `Vence ${name}` },
};

/** One style per label, in the order the events appear. */
export function distinctStyles(types: CalendarEventType[]): EventStyle[] {
  return [...new Map(types.map((type) => [EVENT_STYLES[type].label, EVENT_STYLES[type]])).values()];
}
