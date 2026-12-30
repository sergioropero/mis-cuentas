const DAVIBANK_PURCHASE =
  /Comercio\s+(.+?)\s+Monto\s+(?:([A-Z]{3})\s*|\$\s*)?([\d.,]+)\s+Fecha\s+(\d{4}\/\d{2}\/\d{2})\s+Hora\s+(\d{1,2}:\d{2})/i;

function readDavibankStatement(content) {
  const cutoff = content.match(/Fecha de corte\D{0,20}(\d{1,2} [a-z]{3}\.? \d{4})/i);
  const due = content.match(/Fecha de pago\D{0,20}(\d{1,2} [a-z]{3}\.? \d{4})/i);
  const total = content.match(/pago total a la fecha de corte\s*\$?\s*([\d.,]+)/i);
  const minimum = content.match(/tu pago m[ií]nimo\s*\$?\s*([\d.,]+)/i);
  if (!cutoff || !due || !total) return null;
  return statementNotice({
    accountId: ACCOUNT.DAVIBANK_CARD,
    cutoffDate: parseDate(cutoff[1]),
    dueDate: parseDate(due[1]),
    total: parseAmount(total[1]),
    minimum: minimum ? parseAmount(minimum[1]) : null,
  });
}

const davibankParser = {
  /** Also reads the emails forwarded from Outlook, whose sender is the owner. */
  handles: ({ from, forwardingEmail }) => /(davibank|davivienda)\.com$/.test(from) || (!!forwardingEmail && from === forwardingEmail),
  ignores: ({ from }) => /@envios\.davibank\.com$/.test(from), // advertising
  parse: (content) => {
    if (/siguiente inscripci[oó]n/i.test(content)) return IGNORED;
    const purchase = content.match(DAVIBANK_PURCHASE);
    if (!purchase) return readDavibankStatement(content);
    const [, counterparty, currency, amount, date, time] = purchase;
    return transactionNotice({ type: 'purchase', accountId: ACCOUNT.DAVIBANK_CARD, currency, amount, counterparty, date, time });
  },
};
