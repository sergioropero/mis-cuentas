const EDITABLE_SETTINGS = {
  usdRate: { key: SETTING.USD_RATE, validate: (value) => Validate.nonNegativeAmount(value) },
  cashCountDays: {
    key: SETTING.CASH_COUNT_DAYS,
    validate: (value) => {
      const days = Validate.positiveAmount(value);
      ensure(Number.isInteger(days) && days <= 90, 'Elige entre 1 y 90 días');
      return days;
    },
  },
};

/** Categories, budgets, subscriptions, rules and settings. */
class PlanningCommands {
  constructor(repository, settingsStore) {
    this.repository = repository;
    this.settingsStore = settingsStore;
    this.lookup = new Lookup(repository);
  }

  handlers() {
    return {
      saveCategory: (request) => this.saveCategory(request),
      saveBudget: (request) => this.saveBudget(request),
      saveSubscription: (request) => this.saveSubscription(request),
      dismissCounterparty: (request) => this.dismissCounterparty(request),
      forgetRule: (request) => this.forgetRule(request),
      resolveReviewItem: (request) => this.resolveReviewItem(request),
      saveSetting: (request) => this.saveSetting(request),
    };
  }

  /** With `previousName`, renames the category in the whole history. */
  saveCategory(request) {
    const name = Validate.requiredText(request.name, 'Escribe el nombre de la categoría', 40);
    const previousName = Validate.text(request.previousName, 40);
    const existing = this.findCategory(previousName || name);
    if (previousName) ensure(existing, 'No encontré esa categoría');
    if (previousName && previousName !== name) {
      ensure(!this.findCategory(name), 'Ya existe una categoría con ese nombre');
      this.renameCategory(previousName, name);
    }
    this.repository.upsert('categories', existing, {
      name,
      icon: Validate.token(request.icon, existing?.icon ?? 'tag'),
      order: existing?.order ?? this.repository.all('categories').length + 1,
    });
  }

  findCategory(name) {
    return this.repository.find('categories', (category) => category.name === name);
  }

  renameCategory(previousName, name) {
    ['transactions', 'rules', 'budgets'].forEach((table) => {
      this.repository
        .all(table)
        .filter((record) => record.category === previousName)
        .forEach((record) => this.repository.update(table, { ...record, category: name }));
    });
  }

  /** A limit of 0 removes the budget from that month on, without changing the previous ones. */
  saveBudget(request) {
    const category = Validate.requiredText(request.category, 'Elige una categoría', 40);
    const startMonth = Validate.month(request.startMonth);
    const existing = this.repository.find('budgets', (budget) => budget.category === category && budget.startMonth === startMonth);
    this.repository.upsert('budgets', existing, { category, startMonth, limit: Validate.nonNegativeAmount(request.limit) });
  }

  saveSubscription(request) {
    const id = Validate.id(request.id, 'subscription');
    const name = Validate.requiredText(request.name, 'Escribe el nombre', 60);
    if (request.accountId) this.lookup.account(request.accountId);
    this.repository.upsert('subscriptions', this.repository.findById('subscriptions', id), {
      id,
      name,
      key: normalizeName(request.key || name),
      amount: Validate.positiveAmount(request.amount),
      currency: Validate.currency(request.currency),
      day: Validate.dayOfMonth(request.day),
      accountId: request.accountId || '',
      status: Validate.oneOf(request.status || 'active', ['active', 'cancelled', 'dismissed'], 'Estado no válido'),
    });
  }

  findRule(request) {
    const key = normalizeName(request.key);
    ensure(key, 'Falta el destinatario');
    return { key, rule: this.repository.find('rules', (rule) => rule.key === key) };
  }

  dismissCounterparty(request) {
    const { key, rule } = this.findRule(request);
    this.repository.upsert('rules', rule, { type: '', category: '', alias: '', ...rule, key, dismissed: true });
  }

  forgetRule(request) {
    const { rule } = this.findRule(request);
    if (rule) this.repository.remove('rules', rule);
  }

  resolveReviewItem({ id }) {
    const item = this.repository.findById('reviewItems', id);
    if (item) this.repository.remove('reviewItems', item);
  }

  saveSetting({ name, value }) {
    ensure(Object.hasOwn(EDITABLE_SETTINGS, name), 'Ajuste no válido');
    const { key, validate } = EDITABLE_SETTINGS[name];
    this.settingsStore.save(key, validate(value));
  }
}
