import type { Command, CommandOf } from '../../data/commands';
import { formatMoney } from '../../ui/format';

type Descriptions = { [Action in Command['action']]: (command: CommandOf<Action>) => string };
const DESCRIPTIONS: Descriptions = {
  addTransaction: ({ counterparty, amount }) => `Agregar ${counterparty || 'transferencia'}, ${formatMoney(amount)}`,
  classifyTransaction: () => 'Cambiar un movimiento',
  deleteTransaction: () => 'Eliminar un movimiento',
  saveAccount: ({ name }) => `Guardar ${name}`,
  saveBalance: ({ amount }) => `Saldo de ${formatMoney(amount)}`,
  closeInvestment: () => 'Cerrar una inversión',
  updateStatement: () => 'Cambiar un extracto',
  saveSetting: () => 'Cambiar un ajuste',
  saveLoan: ({ person }) => `Préstamo a ${person}`,
  closeLoan: () => 'Cerrar un préstamo',
  markAsRepayment: () => 'Marcar una devolución',
  markAsCashExchange: () => 'Marcar un cambio por efectivo',
  saveSubscription: ({ name }) => `Guardar la suscripción ${name}`,
  resolveReviewItem: () => 'Resolver un aviso',
};

export function describeCommand<Action extends Command['action']>(command: CommandOf<Action>): string {
  return DESCRIPTIONS[command.action as Action](command);
}
