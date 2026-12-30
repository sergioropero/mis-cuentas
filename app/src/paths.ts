const accountPath = (id: string, page = '') => `/accounts/${encodeURIComponent(id)}${page}`;

export const paths = {
  home: '/',
  transactions: '/transactions',
  expenses: '/transactions?filter=expenses',
  transaction: (id: string) => `/transactions/${encodeURIComponent(id)}`,
  /** Opens a transaction ready to answer who the counterparty is. */
  identifyCounterparty: (id: string) => `/transactions/${encodeURIComponent(id)}?remember=1`,
  /** Opens money received ready to confirm that it repays a loan. */
  confirmRepayment: (id: string, loanId: string) => `/transactions/${encodeURIComponent(id)}?repays=${encodeURIComponent(loanId)}`,
  add: '/add',
  addTo: (accountId: string) => `/add?account=${encodeURIComponent(accountId)}`,
  /** Opens a transfer between accounts ready to write how much was exchanged. */
  exchangeTo: (accountId: string) => `/add?exchange=${encodeURIComponent(accountId)}`,
  calendar: '/calendar',
  accounts: '/accounts',
  newAccount: '/accounts/new',
  account: (id: string) => accountPath(id),
  editAccount: (id: string) => accountPath(id, '/edit'),
  writeBalance: (id: string) => accountPath(id, '/balance'),
  closeInvestment: (id: string) => accountPath(id, '/close'),
  subscriptions: '/subscriptions',
  newSubscription: '/subscriptions/new',
  subscribeTo: (chargeId: string) => `/subscriptions/new?from=${encodeURIComponent(chargeId)}`,
  subscription: (id: string) => `/subscriptions/${encodeURIComponent(id)}`,
  loans: '/loans',
  newLoan: '/loans/new',
  loan: (id: string) => `/loans/${encodeURIComponent(id)}`,
  repayLoan: (id: string) => `/loans/${encodeURIComponent(id)}/repay`,
  currencies: '/currencies',
  review: '/review',
  more: '/more',
  settings: '/settings',
};
