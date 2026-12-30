import { balanceHistory, type Movement, movementOf } from './balances';
import { dayOf, daysBetween } from './dates';
import { roundToCents } from './money';
import type { Account, Ledger, Statement, Transaction } from './types';

export type PaymentStatus = 'noStatement' | 'missingData' | 'paid' | 'pending' | 'overdue';

export interface CardStatus {
  /** What is owed today, purchases after the cutoff included. Null when there is nothing to start from. */
  debt: number | null;
  statement: Statement | null;
  amountDue: number;
  newPurchases: number;
  status: PaymentStatus;
  daysLeft: number | null;
  estimated: boolean;
  unconverted: number;
}

interface CardCycle {
  statement: Statement | null;
  cutoff: string;
  purchases: Movement;
  payments: number;
}

const PAYMENT_TOLERANCE = 1;
const cutoffOf = (statement: Statement) => statement.cutoffDate || statement.receivedOn;

function currentCycle(card: Account, ledger: Ledger): CardCycle {
  const statements = ledger.statements.filter((statement) => statement.accountId === card.id);
  const statement = statements.sort((a, b) => cutoffOf(b).localeCompare(cutoffOf(a)))[0] ?? null;
  const cutoff = statement ? cutoffOf(statement) : '';
  const isAfterCutoff = (transaction: Transaction) => dayOf(transaction.date) > cutoff;
  return {
    statement,
    cutoff,
    purchases: movementOf(card, ledger, (transaction) => isAfterCutoff(transaction) && transaction.fromAccountId === card.id),
    payments: movementOf(card, ledger, (transaction) => isAfterCutoff(transaction) && transaction.toAccountId === card.id).amount,
  };
}

const isPaid = ({ statement, payments }: CardCycle) =>
  !!statement && (statement.paid || (statement.total !== null && payments >= statement.total - PAYMENT_TOLERANCE));

function paymentStatus(cycle: CardCycle, daysLeft: number | null): PaymentStatus {
  if (!cycle.statement) return 'noStatement';
  if (isPaid(cycle)) return 'paid';
  if (cycle.statement.total === null || daysLeft === null) return 'missingData';
  return daysLeft < 0 ? 'overdue' : 'pending';
}

function debtFromStatement(cycle: CardCycle, amountDue: number, newPurchases: number): number | null {
  const total = cycle.statement?.total ?? null;
  if (total === null) return null;
  const overpaid = isPaid(cycle) ? Math.max(0, cycle.payments - total) : 0;
  return roundToCents(amountDue + newPurchases - overpaid);
}

export function cardStatus(card: Account, ledger: Ledger, today: string): CardStatus {
  const cycle = currentCycle(card, ledger);
  const { statement, purchases } = cycle;
  const total = statement?.total ?? null;
  const daysLeft = statement?.dueDate ? daysBetween(today, statement.dueDate) : null;
  const amountDue = total === null || isPaid(cycle) ? 0 : roundToCents(total - cycle.payments);
  const newPurchases = roundToCents(-purchases.amount);
  const debt = debtFromStatement(cycle, amountDue, newPurchases);
  const result: CardStatus = {
    debt,
    statement,
    amountDue,
    newPurchases,
    daysLeft,
    status: paymentStatus(cycle, daysLeft),
    estimated: purchases.estimated,
    unconverted: purchases.unconverted,
  };

  // A debt written by hand after the cutoff is a better starting point than the statement.
  const written = balanceHistory(card.id, ledger).at(-1);
  if (!written || (debt !== null && dayOf(written.date) < cycle.cutoff)) return result;
  const since = movementOf(card, ledger, (transaction) => transaction.date > written.date);
  return { ...result, debt: roundToCents(written.amount - since.amount), estimated: since.estimated, unconverted: since.unconverted };
}
