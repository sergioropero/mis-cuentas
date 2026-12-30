const MAX_MINUTES_APART = 10;
const CHANNEL = { EMAIL: 'email', NOTIFICATION: 'notification', MANUAL: 'manual' };
const MATCH = { SAME_ACCOUNT: 'sameAccount', OTHER_ACCOUNT: 'otherAccount' };
const AUTOMATIC_CATEGORIES = ['', CATEGORY.UNCATEGORIZED, CATEGORY.TRANSFERS, CATEGORY.OTHER_INCOME, 'Efectivo'];

function channelOf(id) {
  if (id.startsWith('notif-')) return CHANNEL.NOTIFICATION;
  return id.startsWith('manual-') ? CHANNEL.MANUAL : CHANNEL.EMAIL;
}

/** What the owner corrected wins over any later notice. */
const wasCorrected = (transaction) => LOAN_RELATED_TYPES.includes(transaction.type) || !AUTOMATIC_CATEGORIES.includes(transaction.category);
const mayBeOwnTransfer = (transaction) => transaction.type === 'ownTransfer' || isUnnamed(transaction);

function describeSameMoney(stored, notice) {
  return (
    stored.currency === notice.currency &&
    stored.status !== 'rejected' &&
    notice.status !== 'rejected' &&
    Math.abs(stored.amount - notice.amount) < 0.01 &&
    minutesBetween(stored.date, notice.date) <= MAX_MINUTES_APART
  );
}

/** The account field that the notice is about, and the one at the other end. */
const sidesOf = (notice) => (directionOf(notice) === DIRECTION.OUT ? ['fromAccountId', 'toAccountId'] : ['toAccountId', 'fromAccountId']);

/** Whether the notice may be the missing end of a stored own transfer. */
function completesTransfer(stored, notice) {
  const [side, oppositeSide] = sidesOf(notice);
  const isMissingSide = !stored[side] && stored[oppositeSide] && stored[oppositeSide] !== notice.accountId;
  const agreesOnOppositeSide = !notice[oppositeSide] || notice[oppositeSide] === stored[oppositeSide];
  // At least one end has to know that it is an own transfer.
  const someEndKnows = stored.type === 'ownTransfer' || notice.type === 'ownTransfer';
  return isMissingSide && agreesOnOppositeSide && someEndKnows && mayBeOwnTransfer(stored);
}

/** Tells whether the notice is about a stored transaction: from the same account, or from the other end of an own transfer. */
function matchNotice(stored, notice) {
  if (!describeSameMoney(stored, notice)) return null;
  const [side, oppositeSide] = sidesOf(notice);
  const reportsThisSide = stored[side] === notice.accountId;
  if (reportsThisSide && stored.accountId === notice.accountId) return MATCH.SAME_ACCOUNT;
  const isOtherEnd = reportsThisSide ? stored[oppositeSide] : completesTransfer(stored, notice);
  return isOtherEnd && mayBeOwnTransfer(notice) ? MATCH.OTHER_ACCOUNT : null;
}

const joinAccounts = (preferred, other) => ({
  fromAccountId: preferred.fromAccountId || other.fromAccountId,
  toAccountId: preferred.toAccountId || other.toAccountId,
});

function mergeOtherEnd(stored, notice) {
  const merged = {
    ...stored,
    ...joinAccounts(stored, notice),
    counterparty: isUnnamed(stored) ? notice.counterparty : stored.counterparty,
  };
  return wasCorrected(stored) ? merged : { ...merged, type: 'ownTransfer', category: '' };
}

/** Notifications say little, so only an email improves what is stored. */
function mergeSameAccount(stored, notice) {
  if (channelOf(notice.id) !== CHANNEL.EMAIL) return stored;
  const merged = { ...stored, counterparty: notice.counterparty, destination: notice.destination || stored.destination };
  const isComplete = stored.fromAccountId && stored.toAccountId;
  if (wasCorrected(stored) || isComplete) return merged;
  return { ...merged, ...joinAccounts(notice, stored), type: notice.type, category: notice.category };
}

/** Adds what the notice knows to the stored transaction, keeping its id and the owner's corrections. */
const mergeNotice = (stored, notice, match) =>
  match === MATCH.OTHER_ACCOUNT ? mergeOtherEnd(stored, notice) : mergeSameAccount(stored, notice);

/**
 * The same money can be reported several times: by email, by notification and from both ends of an own transfer.
 * Each transaction accepts one notice per direction and channel, so two equal payments stay as two.
 */
class TransactionReconciler {
  constructor(repository) {
    this.repository = repository;
  }

  /** Returns what has to be appended; stored transactions that changed are saved here. */
  reconcile(notices) {
    const result = { transactions: [], processedMarks: [], reviewItems: [] };
    if (!notices.length) return result;
    this.stored = this.repository.all('transactions');
    this.marks = new Set(this.repository.all('processedMarks').map((mark) => mark.id));
    notices.forEach((notice) => this.reconcileOne(notice, result));
    return result;
  }

  reconcileOne(notice, result) {
    const candidates = this.findCandidates(notice, result.transactions);
    if (TransactionReconciler.isAmbiguous(candidates)) {
      result.reviewItems.push({
        id: `ambiguous-${notice.id}`,
        date: notice.date,
        sender: notice.accountId,
        subject: `Transferencia de ${notice.amount} con más de una pareja posible`,
        reason: 'Transferencia dudosa',
      });
    }
    const best = TransactionReconciler.isAmbiguous(candidates) ? null : candidates[0];
    if (!best) {
      result.transactions.push(notice);
      return;
    }
    Object.assign(best.transaction, mergeNotice(best.transaction, notice, best.match));
    if (best.transaction.rowNumber) this.repository.update('transactions', best.transaction);
    [TransactionReconciler.seenMark(best.transaction, notice), `merged-${notice.id}`].forEach((id) => {
      this.marks.add(id);
      result.processedMarks.push({ id });
    });
  }

  /** Closest in time first. Notices of the same account win over the other end of a transfer. */
  findCandidates(notice, pending) {
    if (channelOf(notice.id) === CHANNEL.MANUAL) return [];
    const candidates = [...this.stored, ...pending]
      .map((transaction) => ({
        transaction,
        match: matchNotice(transaction, notice),
        minutes: minutesBetween(transaction.date, notice.date),
      }))
      .filter(({ transaction, match }) => match && !this.alreadySeen(transaction, notice))
      .sort((a, b) => a.minutes - b.minutes);
    const sameAccount = candidates.filter(({ match }) => match === MATCH.SAME_ACCOUNT);
    return sameAccount.length ? sameAccount : candidates;
  }

  alreadySeen(transaction, notice) {
    if (this.marks.has(TransactionReconciler.seenMark(transaction, notice))) return true;
    if (directionOf(transaction) !== directionOf(notice)) return false;
    // "par-" is the mark that version 1 left when an email and a notification were joined.
    return channelOf(transaction.id) === channelOf(notice.id) || this.marks.has(`par-${transaction.id}`);
  }

  static seenMark(transaction, notice) {
    return `seen-${transaction.id}-${directionOf(notice)}-${channelOf(notice.id)}`;
  }

  static isAmbiguous(candidates) {
    const routes = new Set(candidates.map(({ transaction }) => `${transaction.fromAccountId}>${transaction.toAccountId}`));
    return candidates[0]?.match === MATCH.OTHER_ACCOUNT && routes.size > 1;
  }
}
