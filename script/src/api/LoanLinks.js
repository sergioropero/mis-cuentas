/** The link between a loan and the transaction that created it. */
class LoanLinks {
  constructor(repository) {
    this.repository = repository;
  }

  /** Undoes the loan of a transaction that stops being one, unless someone already repaid part of it. */
  release(transaction) {
    const loan = this.repository.find('loans', (item) => item.transactionId === transaction.id);
    if (!loan) return;
    const hasRepayments = this.repository.all('transactions').some((item) => item.loanId === loan.id);
    ensure(!hasRepayments, 'Ese préstamo ya tiene devoluciones: quítalas primero');
    this.repository.remove('loans', loan);
  }
}
