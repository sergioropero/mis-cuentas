const accountPath = (id: string, page = '') => `/accounts/${encodeURIComponent(id)}${page}`;

export const paths = {
  home: '/',
  transactions: '/transactions',
  expenses: '/transactions?filter=expenses',
  transaction: (id: string) => `/transactions/${encodeURIComponent(id)}`,
  /** Opens a transaction ready to answer who the counterparty is. */
  identifyCounterparty: (id: string) => `/transactions/${encodeURIComponent(id)}?remember=1`,
  add: '/add',
  addTo: (accountId: string) => `/add?account=${encodeURIComponent(accountId)}`,
  calendar: '/calendar',
  accounts: '/accounts',
  newAccount: '/accounts/new',
  account: (id: string) => accountPath(id),
  editAccount: (id: string) => accountPath(id, '/edit'),
  writeBalance: (id: string) => accountPath(id, '/balance'),
  closeInvestment: (id: string) => accountPath(id, '/close'),
  more: '/more',
  settings: '/settings',
};
