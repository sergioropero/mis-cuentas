const LONG_DATE = '(\\d{1,2} de \\w+ de \\d{4})';
const TWELVE_HOUR_TIME = '(\\d{1,2}:\\d{2} ?[ap])';
const onNequi = (fields) => transactionNotice({ accountId: ACCOUNT.NEQUI, ...fields });
/** Some notices have no date, so the one of the email is used. */
const emailDate = (receivedAt) => ({ date: receivedAt.slice(0, 10).replace(/-/g, '/'), time: receivedAt.slice(11) });

const NEQUI_TEMPLATES = [
  { pattern: /No hemos podido|no se pudo completar/i, read: () => IGNORED },
  template(
    `Hiciste un pago en (.+?) por \\$?\\s?([\\d.,]+) Fecha: El (.+? de \\d{4}) Hora: ${TWELVE_HOUR_TIME}`,
    ([, counterparty, amount, date, time]) => onNequi({ type: 'purchase', amount, counterparty, date, time }),
  ),
  template('Listo tu pago en (.+?) Pagaste con Nequi tu factura por \\$\\s?([\\d.,]+)', ([, counterparty, amount], { receivedAt }) =>
    onNequi({ type: 'purchase', amount, counterparty, category: CATEGORY.UTILITIES, ...emailDate(receivedAt) }),
  ),
  template(
    `Enviaste de manera exitosa \\$?\\s?([\\d.,]+) a la llave (\\S+) de (.+?) el ${LONG_DATE} a las? ${TWELVE_HOUR_TIME}`,
    ([, amount, destination, counterparty, date, time]) => onNequi({ type: 'sent', amount, counterparty, destination, date, time }),
  ),
  template(`Recibiste \\$?\\s?([\\d.,]+) de (.+?) el ${LONG_DATE} a las? ${TWELVE_HOUR_TIME}`, ([, amount, counterparty, date, time]) =>
    onNequi({ type: 'income', amount, counterparty, date, time }),
  ),
];

const nequiParser = {
  handles: ({ from }) => /nequi\.com\.co$/.test(from),
  ignores: ({ subject }) => !/enviaste|recibiste|pago/i.test(subject),
  parse: (content, email) => parseWithTemplates(NEQUI_TEMPLATES, content, email),
};
