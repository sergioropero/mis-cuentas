const NOTIFICATION_RESULT = { IGNORED: 'ignored', REVIEW: 'review', SAVED: 'saved', DUPLICATE: 'duplicate' };

/** Saves the transactions that arrive as phone notifications. */
class NotificationInbox {
  constructor({ repository, classifier, reconciler, clock }) {
    Object.assign(this, { repository, classifier, reconciler, clock });
  }

  receive({ app, title, body }) {
    const accountId = accountForApp(app);
    if (!accountId) throw new Error(`No reconozco la app: ${String(app || 'vacía').slice(0, 40)}`);
    const notification = {
      accountId,
      title: String(title ?? '').slice(0, 200),
      body: String(body ?? '').slice(0, 600),
      receivedAt: formatDateTime(this.clock()),
    };
    const notice = parseNotification(notification);
    if (notice === IGNORED) return NOTIFICATION_RESULT.IGNORED; // verification codes are never stored
    const id = `notif-${Utilities.getUuid()}`;
    if (!notice) return this.sendToReview(id, notification);
    return this.save(this.classifier.classify({ ...notice, id }));
  }

  sendToReview(id, { accountId, title, body, receivedAt }) {
    this.repository.append('reviewItems', [
      { id, date: receivedAt, sender: accountId, subject: `${title}: ${body}`.slice(0, 300), reason: 'Notificación sin reconocer' },
    ]);
    return NOTIFICATION_RESULT.REVIEW;
  }

  save(transaction) {
    const reconciled = this.reconciler.reconcile([transaction]);
    ['transactions', 'processedMarks', 'reviewItems'].forEach((table) => this.repository.append(table, reconciled[table]));
    return reconciled.transactions.length ? NOTIFICATION_RESULT.SAVED : NOTIFICATION_RESULT.DUPLICATE;
  }
}
