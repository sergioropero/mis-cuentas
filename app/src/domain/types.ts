/** Shapes shared with the Apps Script API. Dates are Bogotá wall-clock text: "2026-12-30 10:45". */
export type Currency = string;

export const TRANSACTION_TYPES = [
  'purchase',
  'sent',
  'withdrawal',
  'cardPayment',
  'ownTransfer',
  'income',
  'loan',
  'loanRepayment',
  'cashExchange',
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export interface Transaction {
  id: string;
  date: string;
  /** The account whose bank reported the transaction. */
  accountId: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  counterparty: string;
  destination: string;
  category: string;
  status: 'ok' | 'rejected';
  note: string;
  /** Own accounts the money leaves and enters. Empty when it is someone else's or unknown. */
  fromAccountId: string;
  toAccountId: string;
  loanId: string;
  /** What entered the other account, when it has another currency. */
  receivedAmount: number | null;
  /** Normalized counterparty name, used to group transactions and match rules. */
  key: string;
}

export const ACCOUNT_KINDS = ['bank', 'card', 'cash', 'investment'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];
export type GoalPeriod = 'calendarMonth' | 'billingCycle';
export type InterestPayout = 'atMaturity' | 'monthly';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  currency: Currency;
  color: string;
  order: number;
  archived: boolean;
  source: string;
  cutoffDay: number | null;
  /** Investments only. */
  maturityDate: string;
  expectedInterest: number | null;
  interestPayout: InterestPayout | '';
  returnAccountId: string;
  /** Cards only: purchases a month that free it from its fee, and how the bank counts the month. */
  purchaseGoal: number | null;
  goalPeriod: GoalPeriod | '';
}

/** What the person saw in the bank app or counted in cash. For a card, what was owed. */
export interface Balance {
  id: string;
  accountId: string;
  date: string;
  amount: number;
}

export interface Statement {
  id: string;
  receivedOn: string;
  accountId: string;
  cutoffDate: string;
  dueDate: string;
  total: number | null;
  paid: boolean;
}

export interface Loan {
  id: string;
  person: string;
  amount: number;
  date: string;
  reason: 'loan' | 'cashExchange';
  transactionId: string;
  closed: boolean;
}

export interface Subscription {
  id: string;
  key: string;
  name: string;
  amount: number;
  currency: Currency;
  day: number;
  accountId: string;
  status: 'active' | 'cancelled' | 'dismissed';
}

export interface Rule {
  key: string;
  type: TransactionType | '';
  category: string;
  alias: string;
  dismissed: boolean;
}

export interface Budget {
  category: string;
  startMonth: string;
  limit: number;
}

/** Pesos for one unit of the currency on that day. */
export interface ExchangeRate {
  date: string;
  currency: Currency;
  pesos: number;
}

export interface Settings {
  cashCountDays: number;
}

export interface Ledger {
  transactions: Transaction[];
  accounts: Account[];
  balances: Balance[];
  statements: Statement[];
  loans: Loan[];
  subscriptions: Subscription[];
  rules: Rule[];
  budgets: Budget[];
  rates: ExchangeRate[];
  settings: Settings;
}
