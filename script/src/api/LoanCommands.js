class LoanCommands {
  constructor(repository) {
    this.repository = repository;
    this.lookup = new Lookup(repository);
    this.loans = new LoanLinks(repository);
  }

  handlers() {
    return {
      saveLoan: (request) => this.save(request),
      closeLoan: (request) => this.close(request),
      markAsRepayment: (request) => this.markAsRepayment(request),
      markAsCashExchange: (request) => this.markAsCashExchange(request),
    };
  }

  /** `transactionId` is the outgoing money that was a loan. Without it, the loan is only a reminder. */
  save(request) {
    const id = Validate.id(request.id, 'loan');
    const person = Validate.requiredText(request.person, 'Escribe a quién le prestaste', 60);
    const existing = this.repository.findById('loans', id);
    const source = request.transactionId
      ? this.convertToLoan(this.lookup.transaction(request.transactionId), !existing)
      : { amount: Validate.positiveAmount(request.amount), date: Validate.dateTime(request.date), transactionId: '' };
    this.repository.upsert('loans', existing, { id, person, ...source, reason: 'loan', closed: existing?.closed ?? false });
  }

  convertToLoan(transaction, isNew) {
    ensure(directionOf(transaction) !== DIRECTION.IN, 'Un préstamo sale de tu cuenta');
    if (isNew) this.loans.release(transaction);
    this.repository.update('transactions', withAccounts({ ...transaction, type: 'loan', category: '', loanId: '' }, DIRECTION.OUT));
    return { amount: transaction.amount, date: transaction.date, transactionId: transaction.id };
  }

  close({ id, closed }) {
    this.repository.update('loans', { ...this.lookup.loan(id), closed: !!closed });
  }

  markAsRepayment({ id, loanId }) {
    const transaction = this.lookup.transaction(id);
    this.lookup.loan(loanId);
    ensure(directionOf(transaction) === DIRECTION.IN, 'Una devolución entra a tu cuenta');
    this.repository.update('transactions', withAccounts({ ...transaction, type: 'loanRepayment', category: '', loanId }, DIRECTION.IN));
  }

  /** The owner sent money and got bills back. What is missing stays as money owed. */
  markAsCashExchange({ id, received, loanId, person }) {
    const transaction = this.lookup.transaction(id);
    const receivedAmount = Validate.nonNegativeAmount(received);
    ensure(directionOf(transaction) !== DIRECTION.IN, 'Un cambio por efectivo sale de tu cuenta');
    ensure(transaction.currency === LOCAL_CURRENCY, 'El cambio por efectivo solo funciona en pesos');
    ensure(receivedAmount <= transaction.amount, 'No puedes recibir más de lo que transferiste');
    const missing = transaction.amount - receivedAmount;
    const leavesDebt = missing >= 1;
    if (leavesDebt) Validate.id(loanId, 'loan');

    const previous = this.repository.find('loans', (loan) => loan.transactionId === transaction.id);
    if (previous && !(leavesDebt && previous.id === loanId)) this.loans.release(transaction);
    this.repository.update('transactions', withAccounts({ ...transaction, type: 'cashExchange', category: '', loanId: '' }, DIRECTION.OUT));
    if (!leavesDebt) return;
    this.repository.upsert('loans', this.repository.findById('loans', loanId), {
      id: loanId,
      person: Validate.text(person, 60) || transaction.counterparty,
      amount: missing,
      date: transaction.date,
      reason: 'cashExchange',
      transactionId: transaction.id,
      closed: false,
    });
  }
}
