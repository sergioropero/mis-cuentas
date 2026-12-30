const OUTGOING_TYPES = ['purchase', 'sent', 'withdrawal', 'cardPayment', 'ownTransfer', 'loan', 'cashExchange'];
const INCOMING_TYPES = ['income', 'ownTransfer', 'loanRepayment'];
/** They depend on a loan record, so only their own actions can set them. */
const LOAN_RELATED_TYPES = ['loan', 'loanRepayment', 'cashExchange'];
const TYPES_WITHOUT_CATEGORY = ['ownTransfer', 'withdrawal', 'cardPayment', ...LOAN_RELATED_TYPES];

const DIRECTION = { OUT: 'out', IN: 'in' };
const allowedTypes = (direction) => (direction === DIRECTION.IN ? INCOMING_TYPES : OUTGOING_TYPES);

/** Seen from the account that reported it. Empty when an old own transfer does not say it. */
function directionOf(transaction) {
  if (transaction.fromAccountId || transaction.toAccountId)
    return transaction.fromAccountId === transaction.accountId ? DIRECTION.OUT : DIRECTION.IN;
  if (transaction.type === 'ownTransfer') return '';
  return INCOMING_TYPES.includes(transaction.type) ? DIRECTION.IN : DIRECTION.OUT;
}

function otherOwnAccount(transaction, candidate) {
  if (transaction.type === 'withdrawal' || transaction.type === 'cashExchange') return ACCOUNT.CASH;
  if (transaction.type === 'cardPayment') return transaction.destination ?? '';
  return transaction.type === 'ownTransfer' ? (candidate ?? '') : '';
}

/** Returns the transaction with the own accounts the money leaves and enters. */
function withAccounts(transaction, direction, candidate = '') {
  const other = otherOwnAccount(transaction, candidate);
  return direction === DIRECTION.IN
    ? { ...transaction, fromAccountId: other, toAccountId: transaction.accountId }
    : { ...transaction, fromAccountId: transaction.accountId, toAccountId: other };
}
