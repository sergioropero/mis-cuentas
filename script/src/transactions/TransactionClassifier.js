const CATEGORY_PATTERNS = [
  [
    /hbomax|netflix|spotify|openai|anthropic|claude|google ?one|apple com|microsoft|amazon music|prime video|directv|madridista|disney|youtube/i,
    'Suscripciones',
  ],
  [/virgin|virginco|claro|movistar|tigo|wom|etb|enel|codensa|epm|vanti|acueducto|gas natural|centrales electricas/i, CATEGORY.UTILITIES],
  [/aportes en linea|mi planilla|soi |asopagos|simple sa/i, 'Seguridad social'],
  [/\bara\b|\bd1\b|exito|carulla|olimpica|jumbo|metro|makro|pricesmart|isimo|mercado y ahorro/i, 'Mercado'],
  [/rappi|didi food|burger|burguer|heladeria|restaurante|cafe |pizza|pollo|asadero|panaderia|comidas/i, 'Restaurantes'],
  [/drogueria|unidrogas|farma|cruz verde|cafam|eps|clinica|laboratorio/i, 'Salud'],
  [/uber|didi|cabify|indrive|terpel|primax|texaco|biomax|peaje|terminal/i, 'Transporte'],
  [/wingo|avianca|latam|jetsmart|omio|booking|airbnb|hotel|parque del cafe/i, 'Viajes'],
  [/unir\b|universidad|platzi|udemy|coursera|colegio/i, 'Educación'],
];
const DEFAULT_CATEGORIES = { sent: CATEGORY.TRANSFERS, income: CATEGORY.OTHER_INCOME };

/** Decides what a notice is: first own transfers, then what the owner taught, at last the default category. */
class TransactionClassifier {
  constructor({ ownNames = [], accountKeys = [], rules = [], accountNames = {} }) {
    this.ownNames = ownNames.map((name) => normalizeName(name).split(' ').filter(Boolean)).filter((words) => words.length > 1);
    this.accountKeys = accountKeys;
    this.rules = new Map(rules.map((rule) => [rule.key, rule]));
    this.accountNames = accountNames;
  }

  classify(notice) {
    const direction = directionOf(notice) || DIRECTION.OUT;
    const { transaction, otherAccountId } = this.detectOwnTransfer(notice, direction);
    const classified = this.applyRule(transaction, direction);
    return withAccounts(
      { ...classified, category: classified.category || TransactionClassifier.defaultCategory(classified) },
      direction,
      otherAccountId,
    );
  }

  detectOwnTransfer(notice, direction) {
    const ownKey = this.findOwnKey(notice);
    if (!TransactionClassifier.canBeOwnTransfer(notice) || !(ownKey || this.hasOwnName(notice))) {
      return { transaction: notice, otherAccountId: direction === DIRECTION.OUT ? notice.toAccountId : notice.fromAccountId };
    }
    const transaction = { ...notice, type: 'ownTransfer' };
    const otherAccountId = TransactionClassifier.destinationAccount(notice, ownKey);
    if (!otherAccountId) return { transaction, otherAccountId };
    return { transaction: { ...transaction, counterparty: `A mi ${this.accountNames[otherAccountId] ?? otherAccountId}` }, otherAccountId };
  }

  static canBeOwnTransfer({ type, category }) {
    return (type === 'sent' || type === 'income') && category !== CATEGORY.PAYROLL;
  }

  /** Empty when the bank does not tell which own account received the money. */
  static destinationAccount(notice, ownKey) {
    const isKnown = notice.type === 'sent' && ownKey && ownKey.accountId !== notice.accountId;
    return isKnown ? ownKey.accountId : '';
  }

  hasOwnName(notice) {
    const words = counterpartyKey(notice).split(' ');
    return this.ownNames.some((name) => name.every((word) => words.includes(word)));
  }

  /** The same number can be a key in one bank and an account number in another. */
  findOwnKey(notice) {
    const destination = normalizeAccountKey(notice.destination);
    const matches = destination ? this.accountKeys.filter((key) => normalizeAccountKey(key.value) === destination) : [];
    const kind = notice.counterparty.startsWith('Cuenta ') ? 'accountNumber' : 'key';
    return matches.find((key) => key.kind === kind) ?? (matches.length ? { accountId: '' } : null);
  }

  /** A rule to pay someone does not apply when that person sends money. */
  applyRule(transaction, direction) {
    const rule = this.rules.get(counterpartyKey(transaction));
    if (!rule || (rule.type && !allowedTypes(direction).includes(rule.type))) return transaction;
    return { ...transaction, type: rule.type || transaction.type, category: rule.category || transaction.category };
  }

  static defaultCategory(transaction) {
    if (transaction.type !== 'purchase') return DEFAULT_CATEGORIES[transaction.type] ?? '';
    const name = `${counterpartyKey(transaction)} `;
    return CATEGORY_PATTERNS.find(([pattern]) => pattern.test(name))?.[1] ?? CATEGORY.UNCATEGORIZED;
  }
}
