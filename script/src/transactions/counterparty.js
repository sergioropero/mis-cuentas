/** Counterparty of a notification that does not name anybody. */
const UNNAMED_PREFIX = 'Movimiento ';
const isUnnamed = (transaction) => transaction.counterparty.startsWith(UNNAMED_PREFIX);

const normalizeName = (name) =>
  String(name ?? '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9@ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Groups spellings of the same counterparty. The app has the same function in domain/names.ts. */
const counterpartyKey = (transaction) => normalizeName(transaction.counterparty);

/** "300..." and "@300..." are different keys: they may belong to different banks. */
const normalizeAccountKey = (key) =>
  String(key ?? '')
    .toLowerCase()
    .trim();
