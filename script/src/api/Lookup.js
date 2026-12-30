/** Finds records that a request refers to, or explains what is missing. */
class Lookup {
  constructor(repository) {
    this.repository = repository;
  }

  required(table, id, message) {
    const record = this.repository.findById(table, id);
    ensure(record, message);
    return record;
  }

  account(id) {
    return this.required('accounts', id, 'No encontré esa cuenta');
  }

  transaction(id) {
    return this.required('transactions', id, 'No encontré ese movimiento');
  }

  loan(id) {
    return this.required('loans', id, 'No encontré ese préstamo');
  }
}
