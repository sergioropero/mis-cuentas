const MANUAL_TYPES = ['purchase', 'sent', 'withdrawal', 'cardPayment', 'ownTransfer', 'income', 'loanRepayment'];

/** Changes the owner makes to transactions. */
class TransactionCommands {
  constructor(repository) {
    this.repository = repository;
    this.lookup = new Lookup(repository);
    this.loans = new LoanLinks(repository);
  }

  handlers() {
    return {
      addTransaction: (request) => this.add(request),
      deleteTransaction: (request) => this.delete(request),
      classifyTransaction: (request) => this.classify(request),
    };
  }

  add(request) {
    const id = Validate.id(request.id, 'manual');
    if (this.repository.findById('transactions', id)) return;
    const account = this.lookup.account(request.accountId);
    const type = Validate.oneOf(request.type, MANUAL_TYPES, 'Tipo no válido');
    const base = {
      id,
      type,
      accountId: account.id,
      date: Validate.dateTime(request.date),
      amount: Validate.positiveAmount(request.amount),
      currency: account.currency,
      counterparty: Validate.text(request.counterparty),
      destination: '',
      category: '',
      status: 'ok',
      note: Validate.text(request.note, 200),
      loanId: '',
      receivedAmount: null,
    };
    const movesBetweenOwnAccounts = type === 'ownTransfer' || type === 'cardPayment';
    const transaction = movesBetweenOwnAccounts ? this.betweenOwnAccounts(base, account, request) : this.withOthers(base, request);
    this.repository.append('transactions', [transaction]);
  }

  betweenOwnAccounts(base, account, { otherAccountId, receivedAmount }) {
    const other = this.lookup.account(otherAccountId);
    ensure(other.id !== account.id, 'Elige dos cuentas distintas');
    const isCurrencyExchange = other.currency !== account.currency;
    ensure(!isCurrencyExchange || base.type === 'ownTransfer', 'Las dos cuentas deben tener la misma moneda');
    ensure(base.type !== 'cardPayment' || other.kind === 'card', 'Elige la tarjeta que pagaste');
    const transaction = {
      ...base,
      receivedAmount: isCurrencyExchange ? Validate.positiveAmount(receivedAmount) : null,
      destination: base.type === 'cardPayment' ? other.id : '',
      counterparty: base.counterparty || `A mi ${other.name}`,
    };
    return withAccounts(transaction, DIRECTION.OUT, other.id);
  }

  withOthers(base, { category, loanId }) {
    ensure(base.counterparty, 'Escribe una descripción');
    const isRepayment = base.type === 'loanRepayment';
    if (isRepayment) this.lookup.loan(loanId);
    const fallback = base.type === 'income' ? CATEGORY.OTHER_INCOME : CATEGORY.UNCATEGORIZED;
    const transaction = {
      ...base,
      loanId: isRepayment ? loanId : '',
      category: TYPES_WITHOUT_CATEGORY.includes(base.type) ? '' : Validate.text(category, 40) || fallback,
    };
    return withAccounts(transaction, directionOf(transaction));
  }

  delete({ id }) {
    const transaction = this.repository.findById('transactions', id);
    if (!transaction) return;
    ensure(channelOf(id) === CHANNEL.MANUAL, 'Solo puedes eliminar movimientos agregados a mano');
    this.loans.release(transaction);
    this.repository.remove('transactions', transaction);
  }

  classify(request) {
    const transaction = this.lookup.transaction(request.id);
    ensure(transaction.receivedAmount === null, 'Es un cambio de moneda: elimínalo y agrégalo de nuevo');
    const direction = directionOf(transaction) || DIRECTION.OUT;
    const type = Validate.oneOf(request.type, allowedTypes(direction), 'Ese tipo no corresponde a este movimiento');
    ensure(!LOAN_RELATED_TYPES.includes(type), 'Usa la acción propia de ese tipo');
    const category = Validate.text(request.category, 40);
    const similar = request.remember ? this.findSimilar(transaction, direction) : [];
    const chosen = this.withChosenAccount(
      { ...transaction, loanId: '', note: request.note === undefined ? transaction.note : Validate.text(request.note, 200) },
      type,
      request.otherAccountId,
    );
    // Everything is valid from here on: nothing is half saved.
    this.loans.release(transaction);
    if (request.remember) this.saveRule(transaction, { type, category, alias: Validate.text(request.alias, 60) });
    const others = similar.map((item) => ({
      ...item,
      destination: type === 'cardPayment' ? chosen.transaction.destination : item.destination,
    }));
    [chosen, ...others.map((item) => ({ transaction: item, otherAccountId: '' }))].forEach(({ transaction: item, otherAccountId }) => {
      const updated = { ...item, type, category: TYPES_WITHOUT_CATEGORY.includes(type) ? '' : category };
      this.repository.update(
        'transactions',
        withAccounts(updated, direction, otherAccountId || TransactionCommands.currentOther(item, direction)),
      );
    });
  }

  withChosenAccount(transaction, type, otherAccountId = '') {
    if (otherAccountId) {
      const other = this.lookup.account(otherAccountId);
      ensure(otherAccountId !== transaction.accountId, 'Elige otra cuenta');
      const { currency } = this.lookup.account(transaction.accountId);
      ensure(other.currency === currency, 'Las dos cuentas deben tener la misma moneda');
    }
    if (type !== 'cardPayment') return { transaction, otherAccountId };
    const destination = otherAccountId || transaction.destination;
    ensure(destination, 'Elige la tarjeta que pagaste');
    return { transaction: { ...transaction, destination }, otherAccountId };
  }

  findSimilar(transaction, direction) {
    const key = counterpartyKey(transaction);
    ensure(key && !isUnnamed(transaction), 'Este movimiento no tiene un nombre para recordar');
    return this.repository
      .all('transactions')
      .filter(
        (item) =>
          item.id !== transaction.id &&
          counterpartyKey(item) === key &&
          (directionOf(item) || DIRECTION.OUT) === direction &&
          !LOAN_RELATED_TYPES.includes(item.type),
      );
  }

  saveRule(transaction, rule) {
    const key = counterpartyKey(transaction);
    this.repository.upsert(
      'rules',
      this.repository.find('rules', (item) => item.key === key),
      { ...rule, key, dismissed: false },
    );
  }

  static currentOther(transaction, direction) {
    if (transaction.type !== 'ownTransfer') return '';
    return direction === DIRECTION.OUT ? transaction.toAccountId : transaction.fromAccountId;
  }
}
