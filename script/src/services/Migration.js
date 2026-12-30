const INITIAL_ACCOUNTS = [
  { id: ACCOUNT.BANCOLOMBIA, kind: 'bank', color: 'mustard', source: 'correo' },
  { id: ACCOUNT.NEQUI, kind: 'bank', color: 'purple', source: 'correo y notificaciones' },
  { id: ACCOUNT.LULO, kind: 'bank', color: 'lime', source: 'correo y notificaciones' },
  { id: ACCOUNT.GLOBAL66, kind: 'bank', color: 'blue', source: 'notificaciones' },
  { id: ACCOUNT.CASH, kind: 'cash', color: 'green', source: 'manual' },
  { id: ACCOUNT.NU, kind: 'bank', color: 'graphite', source: 'correo', archived: true },
  { id: ACCOUNT.BANCOLOMBIA_CARD, kind: 'card', color: 'gray', source: 'correo' },
  { id: ACCOUNT.DAVIBANK_CARD, kind: 'card', color: 'red', source: 'correo y notificaciones' },
];
const INITIAL_CATEGORIES = [
  ['Mercado', 'groceries'],
  ['Restaurantes', 'restaurant'],
  ['Transporte', 'transport'],
  [CATEGORY.UTILITIES, 'utilities'],
  ['Suscripciones', 'subscription'],
  ['Salud', 'health'],
  ['Seguridad social', 'insurance'],
  ['Educación', 'education'],
  ['Viajes', 'travel'],
  ['Hogar', 'home'],
  [CATEGORY.TRANSFERS, 'person'],
  [CATEGORY.PAYROLL, 'income'],
  [CATEGORY.RETURNS, 'investment'],
  [CATEGORY.OTHER_INCOME, 'income'],
  [CATEGORY.UNCATEGORIZED, 'tag'],
];

/** Version 1 kept own accounts as "@300=Nequi" or "cuenta 300=Nequi" (account number, not key). */
function parseLegacyOwnAccounts(entries) {
  return entries.map((entry) => {
    const [value, accountId = ''] = entry.split('=');
    const key = normalizeAccountKey(value);
    const isAccountNumber = key.startsWith('cuenta ');
    return { value: key.replace(/^cuenta /, ''), kind: isAccountNumber ? 'accountNumber' : 'key', accountId: accountId.trim() };
  });
}

/** Upgrades the sheet from version 1 to 2. It never deletes transactions and can be repeated. */
class Migration {
  constructor({ repository, settingsStore, inbox, clock }) {
    Object.assign(this, { repository, settingsStore, inbox, clock });
  }

  run(createClassifier) {
    if (this.settingsStore.isCurrentVersion()) return { status: 'alreadyDone' };
    const before = this.totalsByType();
    Object.keys(SHEETS).forEach((table) => this.repository.writeHeaders(table));
    this.seed();
    this.moveAccountKeys();
    const { isComplete, unknownDirection } = this.fillOwnAccounts(createClassifier());
    if (!isComplete) return { status: 'incomplete' };
    const after = this.totalsByType();
    if (before !== after) throw new Error(`Totals do not match. Go back to the copy.\nBefore:\n${before}\nAfter:\n${after}`);
    this.settingsStore.save(SETTING.VERSION, DATA_VERSION);
    return { status: 'done', unknownDirection, totals: after };
  }

  /** Fills the new tables the first time. */
  seed() {
    const isEmpty = (table) => !this.repository.all(table).length;
    if (isEmpty('accounts')) {
      const accounts = INITIAL_ACCOUNTS.map((account, index) => ({
        ...account,
        name: account.id,
        currency: LOCAL_CURRENCY,
        order: index + 1,
      }));
      this.repository.append('accounts', accounts);
    }
    if (isEmpty('categories'))
      this.repository.append(
        'categories',
        INITIAL_CATEGORIES.map(([name, icon], index) => ({ name, icon, order: index + 1 })),
      );
  }

  moveAccountKeys() {
    if (this.repository.all('accountKeys').length) return;
    this.repository.append('accountKeys', parseLegacyOwnAccounts(this.settingsStore.load().legacyOwnAccounts));
  }

  /** Continues where it stopped, because transactions already filled are skipped. */
  fillOwnAccounts(classifier) {
    const startedAt = this.clock().getTime();
    let unknownDirection = 0;
    for (const transaction of this.repository.all('transactions').filter((item) => !item.fromAccountId && !item.toAccountId)) {
      if (this.clock().getTime() - startedAt > MAX_RUN_MS) return { isComplete: false, unknownDirection };
      const updated = this.resolveAccounts(transaction, classifier);
      if (updated) this.repository.update('transactions', updated);
      else unknownDirection++;
    }
    return { isComplete: true, unknownDirection };
  }

  /** Version 1 did not store whether an own transfer left or entered, so its email is read again. */
  resolveAccounts(transaction, classifier) {
    if (transaction.type !== 'ownTransfer') return withAccounts(transaction, directionOf(transaction));
    const original = this.readOriginal(transaction);
    if (original) {
      const { fromAccountId, toAccountId } = classifier.classify(original);
      return { ...transaction, fromAccountId, toAccountId };
    }
    const target = transaction.counterparty.match(/^A mi (.+)$/)?.[1];
    return target ? withAccounts(transaction, DIRECTION.OUT, target) : null;
  }

  readOriginal(transaction) {
    if (channelOf(transaction.id) !== CHANNEL.EMAIL) return null;
    try {
      const notice = parseEmail(this.inbox.open(transaction.id));
      return notice?.kind === 'transaction' && notice.accountId === transaction.accountId ? notice : null;
    } catch (error) {
      console.warn(`Could not read an email again: ${error}`);
      return null;
    }
  }

  totalsByType() {
    const totals = {};
    this.repository.all('transactions').forEach(({ type, currency, amount }) => {
      const key = `${type} ${currency}`;
      const { count, cents } = totals[key] ?? { count: 0, cents: 0 };
      totals[key] = { count: count + 1, cents: cents + Math.round(amount * 100) };
    });
    return Object.keys(totals)
      .sort()
      .map((key) => `${key}: ${totals[key].count} = ${totals[key].cents / 100}`)
      .join('\n');
  }
}
