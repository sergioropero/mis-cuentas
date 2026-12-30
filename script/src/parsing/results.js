/** What a parser can return. `null` means the notice looks relevant but its format is unknown. */
const IGNORED = Object.freeze({ kind: 'ignored' });

/** Builds a transaction notice, or null when the amount or the date cannot be read. */
function transactionNotice({
  type,
  accountId,
  amount,
  date,
  time,
  currency,
  counterparty = '',
  destination = '',
  status = 'ok',
  category = '',
}) {
  const parsedAmount = parseAmount(amount);
  const parsedDate = parseDate(date);
  if (parsedAmount === null || !parsedDate) return null;
  return {
    kind: 'transaction',
    type,
    accountId,
    amount: parsedAmount,
    date: `${parsedDate} ${parseTime(time)}`,
    currency: (currency || LOCAL_CURRENCY).toUpperCase(),
    counterparty: counterparty.trim(),
    destination: destination.trim(),
    status,
    category,
    note: '',
    loanId: '',
  };
}

const statementNotice = ({ accountId, cutoffDate = '', dueDate = '', total = null, minimum = null }) => ({
  kind: 'statement',
  accountId,
  cutoffDate,
  dueDate,
  total,
  minimum,
});

/** A sentence the bank always writes the same way, and how to read it. */
const template = (source, read) => ({ pattern: new RegExp(source, 'i'), read });

/** Returns the result of the first template whose pattern matches the text. */
function parseWithTemplates(templates, content, context) {
  for (const { pattern, read } of templates) {
    const match = content.match(pattern);
    if (match) return read(match, context);
  }
  return null;
}
