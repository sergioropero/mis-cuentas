import type {
  Account,
  AccountKind,
  Balance,
  ExchangeRate,
  Ledger,
  Loan,
  Statement,
  Subscription,
  Transaction,
  TransactionType,
} from '../domain/types';

/** Every value in the tests is made up. */
export const TODAY = '2027-01-15 12:00';

let sequence = 0;
const nextId = (prefix: string) => `${prefix}-${++sequence}`;
/** "15 08:00" is a moment of January 2027; longer text is used as it is. */
const toDate = (moment: string) => (moment.length > 8 ? moment : `2027-01-${moment}`);

export const anAccount = (id: string, kind: AccountKind = 'bank', overrides: Partial<Account> = {}): Account => ({
  id,
  name: id,
  kind,
  currency: 'COP',
  color: 'graphite',
  order: 1,
  archived: false,
  source: 'correo',
  cutoffDay: null,
  maturityDate: '',
  expectedInterest: null,
  interestPayout: '',
  returnAccountId: '',
  purchaseGoal: null,
  goalPeriod: '',
  ...overrides,
});

export const BANCOLOMBIA = anAccount('Bancolombia');
export const NEQUI = anAccount('Nequi');
export const CASH = anAccount('Efectivo', 'cash');
export const CARD = anAccount('TC Davibank', 'card');
export const OTHER_CARD = anAccount('TC Bancolombia', 'card');
export const ACCOUNTS = [
  BANCOLOMBIA,
  NEQUI,
  anAccount('Lulo'),
  anAccount('Global66'),
  CASH,
  anAccount('Nu', 'bank', { archived: true }),
  OTHER_CARD,
  CARD,
];

/** The route tells where money leaves and enters: "Nequi>" or "Bancolombia>Nequi". */
export function aTransaction(
  type: TransactionType,
  route: string,
  amount: number,
  moment: string,
  overrides: Partial<Transaction> = {},
): Transaction {
  const [fromAccountId = '', toAccountId = ''] = route.split('>');
  const counterparty = overrides.counterparty ?? 'Tienda';
  return {
    id: nextId('transaction'),
    date: toDate(moment),
    accountId: fromAccountId || toAccountId,
    type,
    amount,
    currency: 'COP',
    counterparty,
    destination: '',
    category: '',
    status: 'ok',
    note: '',
    fromAccountId,
    toAccountId,
    loanId: '',
    receivedAmount: null,
    key: counterparty.toUpperCase(),
    ...overrides,
  };
}

export const aBalance = (accountId: string, amount: number, moment: string): Balance => ({
  id: nextId('balance'),
  accountId,
  amount,
  date: toDate(moment),
});

export const aStatement = (overrides: Partial<Statement> = {}): Statement => ({
  id: 'statement',
  receivedOn: '2027-01-06',
  accountId: CARD.id,
  cutoffDate: '2027-01-05',
  dueDate: '2027-01-20',
  total: 890300,
  paid: false,
  ...overrides,
});

export const aRate = (currency: string, pesos: number, date: string): ExchangeRate => ({ currency, pesos, date });

export const aLoan = (overrides: Partial<Loan> = {}): Loan => ({
  id: 'loan',
  person: 'Laura',
  amount: 200000,
  date: '2027-01-02 08:00',
  reason: 'loan',
  transactionId: '',
  closed: false,
  ...overrides,
});

export const aSubscription = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: 'subscription',
  key: 'VIDEO',
  name: 'Video',
  amount: 44900,
  currency: 'COP',
  day: 22,
  accountId: '',
  status: 'active',
  ...overrides,
});

export const aLedger = (overrides: Partial<Ledger> = {}): Ledger => ({
  transactions: [],
  accounts: ACCOUNTS,
  balances: [],
  statements: [],
  loans: [],
  subscriptions: [],
  rules: [],
  budgets: [],
  rates: [],
  settings: { cashCountDays: 15 },
  ...overrides,
});
