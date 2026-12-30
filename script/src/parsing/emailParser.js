/** Nu and Global66 only email a monthly statement. */
const monthlyStatementParser = (senderPattern, accountId) => ({
  handles: ({ from }) => senderPattern.test(from),
  ignores: ({ subject }) => !/extracto|estado de cuenta/i.test(subject),
  parse: (_content, { receivedAt }) => statementNotice({ accountId, cutoffDate: receivedAt.slice(0, 10) }),
});

/**
 * To support another bank, write a parser and add it here. A parser has:
 *   handles(email)          whether the email is from that bank
 *   ignores(email)          optional: emails of that bank that never matter
 *   parse(content, email)   a notice, IGNORED, or null when the format is unknown
 */
const emailParsers = () => [
  bancolombiaStatementParser,
  bancolombiaAlertParser,
  nequiParser,
  luloParser,
  monthlyStatementParser(/(^|[@.])nu\.com\.co$/, ACCOUNT.NU),
  monthlyStatementParser(/global66\.com$/, ACCOUNT.GLOBAL66),
  davibankParser,
];

function parseEmail(email) {
  const parser = emailParsers().find((candidate) => candidate.handles(email));
  if (!parser) return null;
  if (parser.ignores?.(email)) return IGNORED;
  for (const body of email.bodies) {
    const notice = parser.parse(toPlainText(body), email);
    if (notice) return notice;
  }
  return null;
}
