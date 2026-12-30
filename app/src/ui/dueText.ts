import { pluralize } from './format';

export function dueText(daysLeft: number): string {
  if (daysLeft < 0) return `Venció hace ${pluralize(-daysLeft, 'día', 'días')}`;
  if (daysLeft === 0) return 'Vence hoy';
  return daysLeft === 1 ? 'Vence mañana' : `Faltan ${daysLeft} días`;
}
