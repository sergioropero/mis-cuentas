import { roundToCents, sum } from './money';
import { convert } from './rates';
import { isAccepted } from './transactions';
import type { Account, Balance, Ledger, Transaction } from './types';

export interface Movement {
  amount: number;
  /** True when a foreign currency amount was converted with a reference rate. */
  estimated: boolean;
  /** Transactions left out because there is no exchange rate. */
  unconverted: number;
}

export interface AccountBalance extends Movement {
  adjustedOn: string;
}

export interface BalanceAdjustment {
  balance: Balance;
  expected: number;
  difference: number;
}

const touches = (transaction: Transaction, accountId: string) =>
  transaction.fromAccountId === accountId || transaction.toAccountId === accountId;

/** In a currency exchange the money that enters is known, so nothing has to be converted. */
const entersExactly = (transaction: Transaction, account: Account) =>
  transaction.receivedAmount !== null && transaction.toAccountId === account.id;

const isEstimated = (transaction: Transaction, account: Account) =>
  transaction.currency !== account.currency && !entersExactly(transaction, account);

const amountInAccountCurrency = (transaction: Transaction, account: Account, ledger: Ledger): number | null =>
  entersExactly(transaction, account) ? transaction.receivedAmount : convert(ledger, transaction, account.currency, transaction.date);

/** In a cash exchange only the bills received enter; the rest is still owed. */
function stillOwedFromExchange(transaction: Transaction, ledger: Ledger): number {
  if (transaction.type !== 'cashExchange') return 0;
  const pending = ledger.loans.filter((loan) => loan.reason === 'cashExchange' && loan.transactionId === transaction.id);
  return sum(pending.map((loan) => loan.amount));
}

/** How much a transaction changes an account: positive when money enters, null when it cannot be converted. */
function effectOn(account: Account, transaction: Transaction, ledger: Ledger): number | null {
  if (!isAccepted(transaction) || !touches(transaction, account.id)) return 0;
  if (transaction.fromAccountId === transaction.toAccountId) return 0;
  const amount = amountInAccountCurrency(transaction, account, ledger);
  if (amount === null) return null;
  return transaction.fromAccountId === account.id ? -amount : amount - stillOwedFromExchange(transaction, ledger);
}

export function movementOf(account: Account, ledger: Ledger, includes: (transaction: Transaction) => boolean): Movement {
  const movement: Movement = { amount: 0, estimated: false, unconverted: 0 };
  for (const transaction of ledger.transactions.filter(includes)) {
    const effect = effectOn(account, transaction, ledger);
    if (effect === null) {
      movement.unconverted++;
      continue;
    }
    movement.amount += effect;
    movement.estimated ||= effect !== 0 && isEstimated(transaction, account);
  }
  return { ...movement, amount: roundToCents(movement.amount) };
}

export const balanceHistory = (accountId: string, ledger: Ledger) =>
  ledger.balances.filter((balance) => balance.accountId === accountId).sort((a, b) => a.date.localeCompare(b.date));

/** Last balance written by the person plus everything that moved afterwards. Null before the first balance. */
export function accountBalance(account: Account, ledger: Ledger): AccountBalance | null {
  const latest = balanceHistory(account.id, ledger).at(-1);
  if (!latest) return null;
  const movement = movementOf(account, ledger, (transaction) => transaction.date > latest.date);
  return { ...movement, amount: roundToCents(latest.amount + movement.amount), adjustedOn: latest.date };
}

/** Compares each written balance with the calculated one, so a late notice corrects the difference by itself. */
export function balanceAdjustments(account: Account, ledger: Ledger): BalanceAdjustment[] {
  const history = balanceHistory(account.id, ledger);
  return history.slice(1).map((balance, index) => {
    const previous = history[index]!;
    const isBetween = (transaction: Transaction) => transaction.date > previous.date && transaction.date <= balance.date;
    const expected = roundToCents(previous.amount + movementOf(account, ledger, isBetween).amount);
    return { balance, expected, difference: roundToCents(balance.amount - expected) };
  });
}
