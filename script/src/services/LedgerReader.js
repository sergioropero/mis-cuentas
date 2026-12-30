const HISTORY_DAYS = 400;
const MAX_REVIEW_ITEMS = 30;

/** Builds the snapshot the app works with. */
class LedgerReader {
  constructor({ repository, settings, clock }) {
    Object.assign(this, { repository, settings, clock });
  }

  read() {
    const table = (name) => this.repository.all(name).map(LedgerReader.withoutSheetFields);
    const balances = table('balances');
    const since = this.firstDayNeeded(balances);
    return {
      version: Number(DATA_VERSION),
      updatedAt: this.clock().toISOString(),
      transactions: table('transactions')
        .filter((transaction) => transaction.date >= since)
        .map((transaction) => ({ ...transaction, key: counterpartyKey(transaction) })),
      statements: table('statements').filter((statement) => statement.receivedOn >= since),
      reviewItems: table('reviewItems').slice(-MAX_REVIEW_ITEMS),
      balances,
      accounts: table('accounts'),
      accountKeys: table('accountKeys'),
      loans: table('loans'),
      subscriptions: table('subscriptions'),
      categories: table('categories'),
      budgets: table('budgets'),
      rules: table('rules'),
      rates: table('rates').filter((rate) => rate.date >= since),
      settings: { cashCountDays: this.settings.cashCountDays },
    };
  }

  /** An old balance needs every transaction that came after it. */
  firstDayNeeded(balances) {
    const latestByAccount = new Map();
    balances.forEach(({ accountId, date }) => {
      if (date > (latestByAccount.get(accountId) ?? '')) latestByAccount.set(accountId, date);
    });
    const historyStart = formatDay(new Date(this.clock().getTime() - HISTORY_DAYS * MS_PER_DAY));
    return [historyStart, ...[...latestByAccount.values()].map((date) => date.slice(0, 10))].sort()[0];
  }

  static withoutSheetFields({ rowNumber, reminderId, ...record }) {
    return record;
  }
}
