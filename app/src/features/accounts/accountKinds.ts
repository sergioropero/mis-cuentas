import type { AccountKind } from '../../domain/types';

export const KIND_LABELS: Record<AccountKind, string> = {
  bank: 'Cuenta',
  card: 'Tarjeta de crédito',
  cash: 'Billetes',
  investment: 'Inversión',
};
