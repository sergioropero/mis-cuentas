const ACCOUNT_KINDS = ['bank', 'card', 'cash', 'investment'];
const MAX_KEYS_PER_ACCOUNT = 20;
const MAX_PURCHASE_GOAL = 50;

class AccountCommands {
  constructor(repository, reminders) {
    this.repository = repository;
    this.reminders = reminders;
    this.lookup = new Lookup(repository);
  }

  handlers() {
    return {
      saveAccount: (request) => this.save(request),
      saveBalance: (request) => this.saveBalance(request),
      closeInvestment: (request) => this.closeInvestment(request),
      updateStatement: (request) => this.updateStatement(request),
    };
  }

  save(request) {
    const existing = this.repository.findById('accounts', request.id);
    if (!existing) Validate.id(request.id, 'account');
    const account = {
      id: request.id,
      name: Validate.requiredText(request.name, 'Escribe el nombre de la cuenta', 40),
      kind: Validate.oneOf(request.kind, ACCOUNT_KINDS, 'Tipo de cuenta no válido'),
      currency: Validate.currency(request.currency),
      color: Validate.token(request.color, 'graphite'),
      order: existing?.order ?? this.repository.all('accounts').length + 1,
      archived: !!request.archived,
      source: existing?.source ?? 'manual',
      cutoffDay: isBlank(request.cutoffDay) ? null : Validate.dayOfMonth(request.cutoffDay),
      ...AccountCommands.goalFields(request),
      ...this.investmentFields(request),
    };
    if (existing)
      ensure(
        existing.kind === account.kind && existing.currency === account.currency,
        'El tipo y la moneda no se pueden cambiar: crea otra cuenta',
      );
    if (request.keys) this.replaceKeys(account.id, request.keys);
    this.repository.upsert('accounts', existing, account);
  }

  /** How many purchases a month free the card from its fee, and how the bank counts the month. */
  static goalFields({ kind, purchaseGoal, goalPeriod }) {
    if (kind !== 'card' || isBlank(purchaseGoal)) return { purchaseGoal: null, goalPeriod: '' };
    const goal = Number(purchaseGoal);
    ensure(Number.isInteger(goal) && goal >= 1 && goal <= MAX_PURCHASE_GOAL, `La meta va de 1 a ${MAX_PURCHASE_GOAL} compras`);
    return {
      purchaseGoal: goal,
      goalPeriod: Validate.oneOf(goalPeriod || 'calendarMonth', ['calendarMonth', 'billingCycle'], 'Elige cómo se cuentan las compras'),
    };
  }

  investmentFields(request) {
    if (request.kind !== 'investment') return { maturityDate: '', expectedInterest: null, interestPayout: '', returnAccountId: '' };
    const returnAccount = this.lookup.account(request.returnAccountId);
    ensure(
      returnAccount.kind === 'bank' && returnAccount.currency === Validate.currency(request.currency),
      'Elige la cuenta a la que vuelve el dinero',
    );
    return {
      maturityDate: Validate.day(request.maturityDate, 'Elige la fecha de vencimiento'),
      expectedInterest: isBlank(request.expectedInterest) ? null : Validate.nonNegativeAmount(request.expectedInterest),
      interestPayout: Validate.oneOf(request.interestPayout || 'atMaturity', ['atMaturity', 'monthly'], 'Elige cuándo pagan los intereses'),
      returnAccountId: returnAccount.id,
    };
  }

  replaceKeys(accountId, requestedKeys) {
    const others = this.repository.all('accountKeys').filter((key) => key.accountId !== accountId);
    const keys = requestedKeys
      .slice(0, MAX_KEYS_PER_ACCOUNT)
      .map(({ value, kind }) => ({
        value: normalizeAccountKey(Validate.text(value)),
        kind: Validate.oneOf(kind || 'key', ['key', 'accountNumber'], 'Clase de llave no válida'),
        accountId,
      }))
      .filter((key) => key.value);
    keys.forEach((key) => {
      ensure(!/[=,]/.test(key.value), 'La llave tiene un carácter no válido');
      ensure(!others.some((other) => other.value === key.value && other.kind === key.kind), `La llave ${key.value} ya está en otra cuenta`);
    });
    this.repository.replaceAll('accountKeys', [...others, ...keys]);
  }

  /** What the owner sees today in the bank or in the wallet. For a card, what is owed. */
  saveBalance(request) {
    const id = Validate.id(request.id, 'balance');
    const account = this.lookup.account(request.accountId);
    const balance = {
      id,
      accountId: account.id,
      date: Validate.dateTime(request.date),
      amount: Validate.number(request.amount, 'Revisa el saldo'),
    };
    this.repository.upsert('balances', this.repository.findById('balances', id), balance);
  }

  /** The capital goes back to its account without being income; anything above it is a return. */
  closeInvestment(request) {
    const id = Validate.id(request.id, 'manual');
    const investment = this.lookup.account(request.accountId);
    ensure(investment.kind === 'investment', 'Esa cuenta no es una inversión');
    if (this.repository.findById('transactions', id)) return;
    ensure(!investment.archived, 'Esa inversión ya está cerrada');
    this.repository.append('transactions', this.closingTransactions(id, investment, request));
    this.repository.update('accounts', { ...investment, archived: true });
  }

  closingTransactions(id, investment, request) {
    const destination = this.lookup.account(investment.returnAccountId);
    const capital = Validate.positiveAmount(request.capital);
    const received = Validate.positiveAmount(request.received);
    const base = {
      date: Validate.dateTime(request.date),
      currency: investment.currency,
      destination: '',
      status: 'ok',
      note: '',
      loanId: '',
    };
    const capitalReturn = withAccounts(
      {
        ...base,
        id,
        accountId: investment.id,
        type: 'ownTransfer',
        amount: Math.min(capital, received),
        counterparty: `A mi ${destination.name}`,
        category: '',
      },
      DIRECTION.OUT,
      destination.id,
    );
    if (received <= capital) return [capitalReturn];
    const earnings = {
      ...base,
      id: `${id}-returns`,
      accountId: destination.id,
      type: 'income',
      amount: Math.round((received - capital) * 100) / 100,
      counterparty: `Rendimientos ${investment.name}`,
      category: CATEGORY.RETURNS,
    };
    return [capitalReturn, withAccounts(earnings, DIRECTION.IN)];
  }

  updateStatement(request) {
    const statement = this.lookup.required('statements', request.id, 'No encontré ese extracto');
    const optionalDay = (value) => (value === '' ? '' : Validate.day(value));
    const updated = {
      ...statement,
      cutoffDate: request.cutoffDate === undefined ? statement.cutoffDate : optionalDay(request.cutoffDate),
      dueDate: request.dueDate === undefined ? statement.dueDate : optionalDay(request.dueDate),
      total: request.total === undefined ? statement.total : Validate.nonNegativeAmount(request.total),
      paid: request.paid === undefined ? statement.paid : !!request.paid,
    };
    this.repository.update('statements', this.reminders.refresh(updated));
  }
}
