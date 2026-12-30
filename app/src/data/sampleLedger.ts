import { addDays, addMonths, dayInMonth, monthOf } from '../domain/dates';
import { counterpartyKey } from '../domain/names';
import type { Account, AccountKind, Transaction, TransactionType } from '../domain/types';
import type { AppLedger } from './ledgerSchema';

/** Made-up data to try the app without connecting it. Dates are relative to today. */
const CATEGORIES: [name: string, icon: string][] = [
  ['Mercado', 'groceries'],
  ['Restaurantes', 'restaurant'],
  ['Transporte', 'transport'],
  ['Servicios', 'utilities'],
  ['Suscripciones', 'subscription'],
  ['Salud', 'health'],
  ['Educación', 'education'],
  ['Viajes', 'travel'],
  ['Hogar', 'home'],
  ['Transferencias', 'person'],
  ['Nómina', 'income'],
  ['Rendimientos', 'investment'],
  ['Otros ingresos', 'income'],
  ['Sin categoría', 'tag'],
];
const BALANCES: [accountId: string, amount: number][] = [
  ['Bancolombia', -720000],
  ['Nequi', 183400],
  ['Lulo', 1200000],
  ['Global66', 540000],
  ['Efectivo', 180000],
  ['sample-investment', 3000000],
  ['TC Bancolombia', 318600],
];
type TransactionRow = [
  daysAgo: number,
  time: string,
  type: TransactionType,
  route: string,
  amount: number,
  counterparty: string,
  category: string,
];
const TRANSACTIONS: TransactionRow[] = [
  [0, '08:14', 'purchase', 'Nequi>', 18000, 'Almuerzos de la esquina', 'Restaurantes'],
  [0, '07:30', 'income', '>Bancolombia', 3400000, 'Empresa SAS', 'Nómina'],
  [1, '19:20', 'purchase', 'TC Davibank>', 126400, 'Supermercado', 'Mercado'],
  [1, '10:05', 'ownTransfer', 'Bancolombia>Nequi', 200000, 'A mi Nequi', ''],
  [2, '16:40', 'purchase', 'TC Davibank>', 27600, 'Droguería', 'Salud'],
  [5, '12:30', 'purchase', 'Nequi>', 18000, 'Almuerzos de la esquina', 'Restaurantes'],
  [6, '20:10', 'purchase', 'TC Davibank>', 88000, 'Cena', 'Restaurantes'],
  [7, '07:50', 'purchase', 'TC Davibank>', 54300, 'Gasolina', 'Transporte'],
  [8, '21:15', 'purchase', 'TC Davibank>', 50300, 'Taxi', 'Transporte'],
  [9, '13:00', 'purchase', 'TC Bancolombia>', 23900, 'Música', 'Suscripciones'],
  [11, '18:20', 'sent', 'Nequi>', 28000, 'Marta R', 'Transferencias'],
  [12, '15:00', 'purchase', 'Bancolombia>', 65500, 'Mercado del barrio', 'Mercado'],
  [18, '18:20', 'sent', 'Nequi>', 31500, 'Marta R', 'Transferencias'],
  [29, '18:20', 'sent', 'Nequi>', 35000, 'Marta R', 'Transferencias'],
];

function sampleTransaction(
  [daysAgo, time, type, route, amount, counterparty, category]: TransactionRow,
  index: number,
  today: string,
): Transaction {
  const [fromAccountId = '', toAccountId = ''] = route.split('>');
  return {
    id: `sample-${index + 1}`,
    date: `${addDays(today, -daysAgo)} ${time}`,
    accountId: fromAccountId || toAccountId,
    type,
    amount,
    currency: 'COP',
    counterparty,
    destination: '',
    category,
    status: 'ok',
    note: '',
    fromAccountId,
    toAccountId,
    loanId: '',
    key: counterpartyKey(counterparty),
  };
}

function sampleAccounts(today: string): Account[] {
  const account = (id: string, kind: AccountKind, color: string, overrides: Partial<Account> = {}): Account => ({
    id,
    name: id,
    kind,
    color,
    currency: 'COP',
    order: 0,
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
  const accounts = [
    account('Bancolombia', 'bank', 'mustard'),
    account('Nequi', 'bank', 'purple', { source: 'correo y notificaciones' }),
    account('Lulo', 'bank', 'lime'),
    account('Global66', 'bank', 'blue'),
    account('Efectivo', 'cash', 'green', { source: 'manual' }),
    account('sample-investment', 'investment', 'turquoise', {
      name: 'Inversión Virtual',
      source: 'manual',
      maturityDate: dayInMonth(addMonths(monthOf(today), 2), 15),
      expectedInterest: 74000,
      interestPayout: 'atMaturity',
      returnAccountId: 'Bancolombia',
    }),
    account('TC Bancolombia', 'card', 'gray', { cutoffDay: 30 }),
    account('TC Davibank', 'card', 'red', { purchaseGoal: 10, goalPeriod: 'calendarMonth' }),
    account('Nu', 'bank', 'graphite', { archived: true }),
  ];
  return accounts.map((item, index) => ({ ...item, order: index + 1 }));
}

export const sampleLedger = (today: string): AppLedger => ({
  version: 2,
  updatedAt: new Date().toISOString(),
  accounts: sampleAccounts(today),
  balances: BALANCES.map(([accountId, amount], index) => ({
    id: `sample-balance-${index}`,
    accountId,
    amount,
    date: `${addDays(today, -3)} 08:00`,
  })),
  statements: [
    {
      id: 'sample-statement',
      receivedOn: addDays(today, -9),
      accountId: 'TC Davibank',
      cutoffDate: addDays(today, -10),
      dueDate: addDays(today, 5),
      total: 890300,
      paid: false,
    },
  ],
  transactions: TRANSACTIONS.map((row, index) => sampleTransaction(row, index, today)),
  categories: CATEGORIES.map(([name, icon], index) => ({ name, icon, order: index + 1 })),
  subscriptions: [
    {
      id: 'sample-music',
      key: 'MUSICA',
      name: 'Música',
      amount: 23900,
      currency: 'COP',
      day: 5,
      accountId: 'TC Bancolombia',
      status: 'active',
    },
    { id: 'sample-cloud', key: 'NUBE', name: 'Nube', amount: 12900, currency: 'COP', day: 28, accountId: '', status: 'active' },
  ],
  loans: [],
  budgets: [],
  rules: [],
  accountKeys: [],
  reviewItems: [],
  settings: { usdRate: 0, cashCountDays: 15 },
});
