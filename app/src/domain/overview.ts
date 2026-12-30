import { accountBalance } from './balances';
import { cardStatus } from './cards';
import { LOCAL_CURRENCY, roundToCents } from './money';
import { toPesos } from './rates';
import type { Account, Ledger } from './types';

export interface ForeignMoney {
  currency: string;
  amount: number;
  /** With the latest rate. Null when there is none. */
  pesos: number | null;
}

export interface Overview {
  /** Balances in pesos minus every card debt. */
  available: number;
  inAccounts: number;
  debt: number;
  invested: number;
  /** Kept apart: it has to be exchanged before spending it here. */
  otherCurrencies: ForeignMoney[];
  accountsWithoutBalance: Account[];
  estimated: boolean;
  unconverted: number;
}

interface Position {
  amount: number | null;
  estimated: boolean;
  unconverted: number;
}

function positionOf(account: Account, ledger: Ledger, today: string): Position {
  if (account.kind === 'card') {
    const { debt, estimated, unconverted } = cardStatus(account, ledger, today);
    return { amount: debt === null ? null : -debt, estimated, unconverted };
  }
  return accountBalance(account, ledger) ?? { amount: null, estimated: false, unconverted: 0 };
}

export function overviewOf(ledger: Ledger, today: string): Overview {
  const overview: Overview = {
    available: 0,
    inAccounts: 0,
    debt: 0,
    invested: 0,
    otherCurrencies: [],
    accountsWithoutBalance: [],
    estimated: false,
    unconverted: 0,
  };
  for (const account of ledger.accounts.filter((candidate) => !candidate.archived))
    addToOverview(overview, account, positionOf(account, ledger, today));
  overview.inAccounts = roundToCents(overview.inAccounts);
  overview.debt = roundToCents(overview.debt);
  overview.available = roundToCents(overview.inAccounts - overview.debt);
  overview.otherCurrencies = overview.otherCurrencies.map((money) => ({ ...money, pesos: toPesos(ledger, money, today) }));
  return overview;
}

function addForeignMoney(overview: Overview, currency: string, amount: number): void {
  const existing = overview.otherCurrencies.find((money) => money.currency === currency);
  if (existing) existing.amount = roundToCents(existing.amount + amount);
  else overview.otherCurrencies.push({ currency, amount, pesos: null });
}

function addToOverview(overview: Overview, account: Account, { amount, estimated, unconverted }: Position): void {
  const isLocal = account.currency === LOCAL_CURRENCY;
  // Invested money cannot be spent yet, so it never counts as available.
  if (account.kind === 'investment') {
    if (isLocal) overview.invested += amount ?? 0;
    return;
  }
  if (amount === null) {
    overview.accountsWithoutBalance.push(account);
    return;
  }
  overview.estimated ||= estimated;
  overview.unconverted += unconverted;
  if (!isLocal) addForeignMoney(overview, account.currency, amount);
  else if (account.kind === 'card') overview.debt -= amount;
  else overview.inAccounts += amount;
}
