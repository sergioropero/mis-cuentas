/** Google stops a run after 6 minutes; the rest is read in the next one. */
const MAX_RUN_MS = 240000;
const KEPT_MARKS = /^(par|seen|merged)-/;

/** Turns new bank emails into transactions, statements or items to review. */
class EmailSync {
  constructor({ repository, settings, inbox, classifier, reconciler, reminders, clock }) {
    Object.assign(this, { repository, settings, inbox, classifier, reconciler, reminders, clock });
  }

  run(days) {
    const startedAt = this.clock().getTime();
    const batch = { notices: [], statements: [], reviewItems: [], processedMarks: [], isPartial: false };
    for (const id of this.findNewIds(days)) {
      if (this.clock().getTime() - startedAt > MAX_RUN_MS) {
        batch.isPartial = true;
        break;
      }
      this.readEmail(this.inbox.open(id), batch);
      batch.processedMarks.push({ id });
    }
    return this.save(batch);
  }

  findNewIds(days) {
    const processed = new Set(this.repository.all('processedMarks').map((mark) => mark.id));
    return this.inbox.listIds({ days, forwardingEmail: this.settings.forwardingEmail }).filter((id) => !processed.has(id));
  }

  readEmail(email, batch) {
    const { id, from, subject, receivedAt } = email;
    const sendToReview = (reason) => batch.reviewItems.push({ id, date: receivedAt, sender: from, subject, reason });
    if (this.settings.verifySender && !isAuthenticSender(from, email.authenticationResults)) {
      sendToReview('Remitente sin verificar');
      return;
    }
    const notice = parseEmail({ ...email, forwardingEmail: this.settings.forwardingEmail });
    if (!notice) sendToReview('Formato desconocido');
    else if (notice.kind === 'transaction') batch.notices.push(this.classifier.classify({ ...notice, id }));
    else if (notice.kind === 'statement')
      batch.statements.push({ ...notice, id, receivedOn: receivedAt.slice(0, 10), paid: false, reminderId: '' });
  }

  save({ notices, statements, reviewItems, processedMarks, isPartial }) {
    const reconciled = this.reconciler.reconcile(notices);
    const allReviewItems = [...reviewItems, ...reconciled.reviewItems];
    this.repository.append('transactions', reconciled.transactions);
    this.repository.append(
      'statements',
      statements.map((statement) => this.reminders.refresh(statement)),
    );
    this.repository.append('reviewItems', allReviewItems);
    this.repository.append('processedMarks', [...processedMarks, ...reconciled.processedMarks]);
    return { added: reconciled.transactions.length, toReview: allReviewItems.length, isPartial };
  }

  /** Forgets the emails that left nothing in the sheet, so they are read again after the parsers learn a format. */
  forgetIgnoredEmails() {
    const marks = this.repository.all('processedMarks');
    const saved = ['transactions', 'statements', 'reviewItems'].flatMap((table) => this.repository.all(table).map((record) => record.id));
    const used = new Set([...saved, ...marks.filter(({ id }) => id.startsWith('merged-')).map(({ id }) => id.slice('merged-'.length))]);
    this.repository.replaceAll(
      'processedMarks',
      marks.filter(({ id }) => used.has(id) || KEPT_MARKS.test(id)),
    );
  }

  /** Forgets the emails waiting for review, so they are read again. Notifications stay: they cannot be read twice. */
  forgetReviewItems() {
    const items = this.repository.all('reviewItems');
    const emails = new Set(items.map((item) => item.id).filter((id) => !/^(notif|ambiguous)-/.test(id)));
    const marks = this.repository.all('processedMarks').filter((mark) => !emails.has(mark.id));
    this.repository.replaceAll('processedMarks', marks);
    this.repository.replaceAll(
      'reviewItems',
      items.filter((item) => !emails.has(item.id)),
    );
  }
}
