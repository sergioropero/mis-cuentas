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
  ['sample-euros', 1200],
  ['Efectivo', 180000],
  ['sample-investment', 3000000],
  ['TC Bancolombia', 318600],
];
const RATES: [currency: string, pesos: number[]][] = [
  ['USD', [3748, 3755, 3755, 3731, 3719, 3726, 3712]],
  ['EUR', [4362, 4370, 4370, 4381, 4366, 4390, 4398]],
];
const LOAN_ID = 'sample-loan';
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
  [10, '12:40', 'loanRepayment', '>Nequi', 80000, 'Laura', ''],
  [20, '09:15', 'loan', 'Nequi>', 200000, 'Laura', ''],
  [4, '06:00', 'purchase', 'TC Bancolombia>', 44900, 'Video', 'Suscripciones'],
  [34, '06:00', 'purchase', 'TC Bancolombia>', 44900, 'Video', 'Suscripciones'],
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
    loanId: type === 'loanRepayment' ? LOAN_ID : '',
    receivedAmount: null,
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
    account('sample-euros', 'bank', 'blue', { name: 'Global66 euros', currency: 'EUR', source: 'manual' }),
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
  loans: [
    {
      id: LOAN_ID,
      person: 'Laura',
      amount: 200000,
      date: `${addDays(today, -20)} 09:15`,
      reason: 'loan',
      transactionId: '',
      closed: false,
    },
  ],
  budgets: [],
  rules: [],
  accountKeys: [],
  reviewItems: [
    {
      id: 'sample-review',
      date: `${addDays(today, -1)} 15:20`,
      sender: 'avisos@banco.example',
      subject: 'Novedades en tu cuenta',
      reason: 'Formato desconocido',
    },
  ],
  rates: RATES.flatMap(([currency, rates]) => rates.map((pesos, index) => ({ currency, pesos, date: addDays(today, index - 6) }))),
  settings: { cashCountDays: 15 },
});
