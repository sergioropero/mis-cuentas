function luloDate(content, receivedAt) {
  const match = content.match(new RegExp(`Fecha ${LONG_DATE} Hora ${TWELVE_HOUR_TIME}`, 'i'));
  return match ? { date: match[1], time: match[2] } : emailDate(receivedAt);
}
const onLulo = (fields) => transactionNotice({ accountId: ACCOUNT.LULO, ...fields });

const LULO_TEMPLATES = [
  { pattern: /No pudimos/i, read: () => IGNORED },
  template('Recibiste \\$\\s?([\\d.,]+) de (.+?) Origen', ([, amount, counterparty], when) =>
    onLulo({ type: 'income', amount, counterparty, ...when }),
  ),
  template(
    'Realizaste una transferencia a (.+?) por \\$\\s?([\\d.,]+)(?:.*?Llave\\s*•?\\s*(\\S+))?',
    ([, counterparty, amount, destination], when) => onLulo({ type: 'sent', amount, counterparty, destination, ...when }),
  ),
  template('Hiciste un pago a (.+?) por \\$\\s?([\\d.,]+)', ([, counterparty, amount], when) =>
    onLulo({ type: 'purchase', amount, counterparty, ...when }),
  ),
];

const luloParser = {
  handles: ({ from }) => /lulobank\.com$/.test(from),
  ignores: ({ subject }) => !/bre-b exitoso|recibiste plata|pago pse/i.test(subject),
  parse: (content, { receivedAt }) => parseWithTemplates(LULO_TEMPLATES, content, luloDate(content, receivedAt)),
};
