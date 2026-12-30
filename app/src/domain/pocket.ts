import { accountBalance } from './balances';
import { LOCAL_CURRENCY, roundToCents, sum } from './money';
import type { Account, Ledger } from './types';

export interface AccountMoney {
  account: Account;
  amount: number;
}

export interface Pocket {
  /** The accounts with the most money, largest first. */
  largest: AccountMoney[];
  /** The remaining accounts with money, together. */
  others: { count: number; amount: number };
}

const isSpendable = ({ kind, currency, archived }: Account) =>
  !archived && currency === LOCAL_CURRENCY && (kind === 'bank' || kind === 'cash');

export function pocketOf(ledger: Ledger, limit: number): Pocket {
  const withMoney = ledger.accounts
    .filter(isSpendable)
    .map((account) => ({ account, amount: accountBalance(account, ledger)?.amount ?? 0 }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const others = withMoney.slice(limit).map(({ amount }) => amount);
  return { largest: withMoney.slice(0, limit), others: { count: others.length, amount: roundToCents(sum(others)) } };
}
