/** Reads the text of a phone notification: looks for an amount and a verb, whatever the bank. */
const SECRET = /c[oó]digo|clave|contrase[ñn]a|token|\botp\b|inici(o|aste) (de )?sesi[oó]n/i;
const FAILED = /rechazad|no (se pudo|pudimos|hemos podido|fue exitos)|fallid|fondos insuficientes/i;
const NOT_A_TRANSACTION =
  /pre-?aprobad|cr[eé]dito disponible|descuento|gana(r|te)?\b|sorteo|aprovecha|promo|hasta \$|te pidi|te est[aá]n? (pidiendo|cobrando)|solicit/i;
/** The account that paid the card already reports the payment. */
const CARD_PAYMENT_OR_STATEMENT =
  /(recibimos|registramos|aplicamos|recibido).*(pago|abono)|(pago|abono).*(recibido|exitoso|aplicado|a tu tarjeta)|extracto|fecha de pago|pago m[ií]nimo/i;
const NOTIFICATION_AMOUNT = /(?:\$|COP|(USD|EUR|GBP))\s?(\d[\d.,]*)/i;
/** What a bank says about money that already moved. */
const MONEY_MOVED =
  'te (?:envi[oó]|enviaron|pas[oó]|pasaron|transfiri[oó]|transfirieron|consign[oó]|consignaron)|recibiste|enviaste|transferiste|pasaste|pagaste|sacaste|retiraste';
/** Between Nequi accounts the amount has no sign: "Ana te envió 100, ¡lo mejor!" */
const AMOUNT_WITHOUT_SIGN = new RegExp(`(?<=(?:${MONEY_MOVED}) )()(\\d[\\d.,]*)(?=[\\s!¡]|$)`, 'i');
const MOVED_SOME_NUMBER = new RegExp(`(?:${MONEY_MOVED}).*\\d`, 'i');

const NOTIFICATION_VERBS = [
  {
    type: 'income',
    pattern:
      /recibiste|te (envi[oó]|enviaron|lleg[oó]|lleg[aó]ron|pas[oó]|pasaron|consign|transfiri|recarg)|lleg[oó] plata|recarga exitosa|recargaste/i,
    preposition: '(?:de|por parte de)',
  },
  { type: 'withdrawal', pattern: /retiraste|sacaste|retiro/i, preposition: '(?:en|a)' },
  { type: 'sent', pattern: /enviaste|transferiste|env[ií]o|pasaste/i, preposition: '(?:a|para)' },
  { type: 'purchase', pattern: /pagaste|compraste|compra|pago/i, preposition: '(?:en|a)' },
];

const isCardAccount = (accountId) => accountId.startsWith('TC ');

function isIrrelevant(content, accountId) {
  if (SECRET.test(content) || FAILED.test(content) || NOT_A_TRANSACTION.test(content)) return true;
  return isCardAccount(accountId) && CARD_PAYMENT_OR_STATEMENT.test(content);
}

function findCounterparty(content, { type, preposition }) {
  const afterPreposition = new RegExp(
    `\\s${preposition} (?:la llave \\S+ de )?([A-ZÁÉÍÓÚÑ0-9@][^.,!¡¿?]{1,50}?)(?= (?:por|el|desde|con|a las?|en tu|a tu|fue|de manera)\\b|[.,!¡¿?]|$)`,
  );
  const match = content.match(afterPreposition);
  if (match) return match[1].trim();
  // "Ana te envió $20.000"
  const sender = type === 'income' && content.match(/([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ ]{1,50}?) te (?:envi|pas|transfiri|consign)/);
  return sender ? sender[1].trim() : '';
}

/** Returns IGNORED when it is not a transaction and null when it looks like one but cannot be understood. */
function parseNotification({ title, body, accountId, receivedAt }) {
  const content = toPlainText(`${title}. ${body}`);
  if (isIrrelevant(content, accountId)) return IGNORED;
  const foundAmount = content.match(NOTIFICATION_AMOUNT) ?? content.match(AMOUNT_WITHOUT_SIGN);
  if (!foundAmount) return MOVED_SOME_NUMBER.test(content) ? null : IGNORED;
  const verb = NOTIFICATION_VERBS.find(({ pattern }) => pattern.test(content));
  if (!verb) return null;
  const [amountText, currency, amount] = foundAmount;
  const withoutAmount = content.replace(amountText, ' ').replace(/\s+/g, ' ');
  return transactionNotice({
    type: verb.type,
    accountId,
    currency,
    amount,
    counterparty: findCounterparty(withoutAmount, verb) || `${UNNAMED_PREFIX}${accountId}`,
    date: receivedAt.slice(0, 10).replace(/-/g, '/'),
    time: receivedAt.slice(11),
  });
}

const APP_ACCOUNTS = [
  [/nequi/i, ACCOUNT.NEQUI],
  [/lulo/i, ACCOUNT.LULO],
  [/global ?66/i, ACCOUNT.GLOBAL66],
  [/davibank/i, ACCOUNT.DAVIBANK_CARD],
  [/bancolombia/i, ACCOUNT.BANCOLOMBIA],
  [/^nu( |$)|nubank/i, ACCOUNT.NU],
];
/** "Nequi Colombia" -> "Nequi". The name comes from the Shortcuts automation. */
const accountForApp = (appName) => APP_ACCOUNTS.find(([pattern]) => pattern.test(appName ?? ''))?.[1] ?? '';
