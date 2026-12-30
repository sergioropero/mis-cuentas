const BANK_SENDERS = [
  'notificacionesbancolombia.com',
  'notificacionesbancolombia.com.co',
  'documentosbancolombia.com',
  'davibank.com',
  'extractos.davivienda.com',
  'notificaciones@nequi.com.co',
  'somos@nequi.com.co',
  'notificaciones@lulobank.com',
  'nu@nu.com.co',
  'mail.global66.com',
];
const PAGE_SIZE = 200;

/** Read-only access to the bank emails. */
class GmailInbox {
  constructor(messages) {
    this.messages = messages;
  }

  /** Oldest first. */
  listIds({ days, forwardingEmail }) {
    const senders = BANK_SENDERS.map((sender) => `from:${sender}`);
    if (forwardingEmail) senders.push(`(from:${forwardingEmail} davibank)`);
    const query = `{${senders.join(' ')}} newer_than:${days}d`;
    const ids = [];
    let pageToken;
    do {
      const page = this.messages.list('me', { q: query, maxResults: PAGE_SIZE, pageToken });
      ids.push(...(page.messages ?? []).map((message) => message.id));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return ids.reverse();
  }

  open(id) {
    const { payload, internalDate } = this.messages.get('me', id, { format: 'full' });
    const headersNamed = (name) => payload.headers.filter((header) => header.name.toLowerCase() === name).map((header) => header.value);
    const [sender = ''] = headersNamed('from');
    const parts = GmailInbox.flatten(payload);
    return {
      id,
      from: (sender.match(/<([^>]+)>/)?.[1] ?? sender).trim().toLowerCase(),
      subject: headersNamed('subject')[0] ?? '',
      authenticationResults: headersNamed('authentication-results'),
      receivedAt: formatDateTime(new Date(Number(internalDate))),
      bodies: parts.filter(GmailInbox.isReadable).map(GmailInbox.decode),
      attachmentNames: parts.filter((part) => part.filename).map((part) => part.filename),
    };
  }

  static flatten(part) {
    return part.filename ? [part] : [part, ...(part.parts ?? []).flatMap(GmailInbox.flatten)];
  }

  static isReadable(part) {
    return !part.filename && /^text\/(plain|html)/.test(part.mimeType ?? '') && !!part.body?.data;
  }

  static decode({ headers = [], body }) {
    const contentType = headers.find((header) => header.name.toLowerCase() === 'content-type')?.value ?? '';
    const charset = contentType.match(/charset="?([\w-]+)/i)?.[1] ?? 'UTF-8';
    const bytes = typeof body.data === 'string' ? Utilities.base64DecodeWebSafe(body.data) : body.data;
    return Utilities.newBlob(bytes).getDataAsString(charset);
  }
}
