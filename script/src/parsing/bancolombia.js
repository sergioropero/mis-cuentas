const DATE = '(\\d{1,2}\\/\\d{1,2}\\/\\d{2,4})';
const TIME = '(\\d{1,2}:\\d{2}(?::\\d{2})?)';
const MONEY = '(?:([A-Z]{3})|\\$)\\s?([\\d.,]+)';
const OWN_ACCOUNT = '\\*{0,2}\\s?\\d+';
const onBancolombia = (fields) => transactionNotice({ accountId: ACCOUNT.BANCOLOMBIA, ...fields });

/** Bancolombia sends every alert with the same subject, so each one is recognized by its text. */
const BANCOLOMBIA_TEMPLATES = [
  template(`tu compra en (.+?) por ${MONEY} no fue exitosa.*?${TIME}\\.\\s?${DATE}`, ([, counterparty, currency, amount, time, date]) =>
    transactionNotice({
      type: 'purchase',
      accountId: ACCOUNT.BANCOLOMBIA_CARD,
      currency,
      amount,
      counterparty,
      date,
      time,
      status: 'rejected',
    }),
  ),

  template(
    `Compraste ${MONEY} en (.+?)(?: con tu (T\\.\\s?\\w+) ${OWN_ACCOUNT})?, el ${DATE} a las ${TIME}(?:\\.? Esta compra esta asociada a (T\\.\\s?\\w+))?`,
    ([, currency, amount, counterparty, card, date, time, associatedCard]) => {
      const isDebit = /deb/i.test(card || associatedCard || '');
      return transactionNotice({
        type: 'purchase',
        accountId: isDebit ? ACCOUNT.BANCOLOMBIA : ACCOUNT.BANCOLOMBIA_CARD,
        currency,
        amount,
        counterparty,
        date,
        time,
      });
    },
  ),

  template(`Retiraste ${MONEY} en nuestro corresponsal (.+?),? el ${DATE} a las ${TIME}`, ([, currency, amount, place, date, time]) =>
    onBancolombia({ type: 'withdrawal', currency, amount, counterparty: `Corresponsal ${place}`, date, time }),
  ),

  template(`Retiraste ${MONEY} en (.+?) de tu .+? el ${DATE} a las ${TIME}`, ([, currency, amount, place, date, time]) =>
    onBancolombia({ type: 'withdrawal', currency, amount, counterparty: `Cajero ${place}`, date, time }),
  ),

  template(
    `pagaste ${MONEY} por c[oó]digo QR desde tu cuenta ${OWN_ACCOUNT} a la llave (\\S+) el ${DATE} a las ${TIME}`,
    ([, currency, amount, key, date, time]) =>
      onBancolombia({ type: 'purchase', currency, amount, counterparty: `QR ${key}`, destination: key, date, time }),
  ),

  template(
    `Pagaste ${MONEY} a (.+?) desde tu producto ${OWN_ACCOUNT} el ${DATE} ${TIME}`,
    ([, currency, amount, counterparty, date, time]) => {
      const paysOtherCard = /davibank|scotiabank|colpatria/i.test(counterparty);
      return onBancolombia({
        type: paysOtherCard ? 'cardPayment' : 'purchase',
        currency,
        amount,
        counterparty,
        destination: paysOtherCard ? ACCOUNT.DAVIBANK_CARD : '',
        date,
        time,
      });
    },
  ),

  template(
    `transferiste ${MONEY} a la llave (\\S+) desde tu cuenta ${OWN_ACCOUNT} a (.+?) el ${DATE} a las ${TIME}`,
    ([, currency, amount, destination, counterparty, date, time]) =>
      onBancolombia({ type: 'sent', currency, amount, counterparty, destination, date, time }),
  ),

  template(
    `Transferiste ${MONEY} desde tu cuenta ${OWN_ACCOUNT} a la cuenta \\*{0,2}\\s?(\\d+) el ${DATE} a las ${TIME}`,
    ([, currency, amount, account, date, time]) =>
      onBancolombia({ type: 'sent', currency, amount, counterparty: `Cuenta ${account}`, destination: account, date, time }),
  ),

  template(
    `Transferiste ${MONEY} por QR desde tu cuenta ${OWN_ACCOUNT} a la cuenta \\*{0,2}\\s?(\\d+),? el (\\d{4}\\/\\d{2}\\/\\d{2}) ${TIME}`,
    ([, currency, amount, account, date, time]) =>
      onBancolombia({ type: 'sent', currency, amount, counterparty: `QR ${account}`, date, time }),
  ),

  template(
    `Transferiste ${MONEY} por Bot[oó]n Bancolombia a (.+?) desde (?:tu )?producto ${OWN_ACCOUNT}\\.? ${DATE} ${TIME}`,
    ([, currency, amount, counterparty, date, time]) => onBancolombia({ type: 'purchase', currency, amount, counterparty, date, time }),
  ),

  template(
    `recibiste una transferencia de (.+?) por ${MONEY} en tu cuenta .+? el ${DATE} a las ${TIME}`,
    ([, counterparty, currency, amount, date, time]) => onBancolombia({ type: 'income', currency, amount, counterparty, date, time }),
  ),

  template(
    `Recibiste una transferencia por ${MONEY} de (.+?) en tu cuenta ${OWN_ACCOUNT},? el ${DATE} a las ${TIME}`,
    ([, currency, amount, counterparty, date, time]) => onBancolombia({ type: 'income', currency, amount, counterparty, date, time }),
  ),

  template(
    `Recibiste un pago de N[oó]mina de (.+?) por ${MONEY} en tu cuenta .+? el ${DATE} a las ${TIME}`,
    ([, counterparty, currency, amount, date, time]) =>
      onBancolombia({ type: 'income', currency, amount, counterparty, date, time, category: CATEGORY.PAYROLL }),
  ),

  // The bank sends this one with date and time swapped: "el 10:33 a las 03/11/2026".
  template(
    `Recibiste un pago por ${MONEY} de (.+?) a tu cuenta .+? el (\\S+) a las (\\S+)`,
    ([, currency, amount, counterparty, first, second]) => {
      const [date, time] = first.includes(':') ? [second, first] : [first, second];
      return onBancolombia({ type: 'income', currency, amount, counterparty, date, time });
    },
  ),
];

const bancolombiaAlertParser = {
  handles: ({ from }) => /notificacionesbancolombia\.com(\.co)?$/.test(from),
  parse: (content) => parseWithTemplates(BANCOLOMBIA_TEMPLATES, content),
};

/** The card statement is an encrypted PDF: only its arrival is known. */
const bancolombiaStatementParser = {
  handles: ({ from }) => /documentosbancolombia\.com$/.test(from),
  parse: (content, { attachmentNames }) =>
    /tarjeta/i.test(`${content} ${attachmentNames.join(' ').replace(/_/g, ' ')}`)
      ? statementNotice({ accountId: ACCOUNT.BANCOLOMBIA_CARD })
      : IGNORED,
};
