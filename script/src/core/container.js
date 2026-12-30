const systemClock = () => new Date();

/** Composition root: the only place that connects the classes with Google's services. */
function createContainer() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const repository = new SheetRepository(spreadsheet);
  const settingsStore = new SettingsStore(repository);
  const lock = new ScriptLock(LockService.getScriptLock());
  const inbox = new GmailInbox(Gmail.Users.Messages);
  const reminders = new PaymentReminders(Calendar.Events, systemClock);
  const reconciler = new TransactionReconciler(repository);

  const exchangeRates = new ExchangeRates({ repository, quotes: new SheetQuotes(spreadsheet), clock: systemClock });

  const createClassifier = () => {
    const { ownNames, legacyOwnAccounts } = settingsStore.load();
    const accountKeys = repository.all('accountKeys');
    return new TransactionClassifier({
      ownNames,
      accountKeys: accountKeys.length ? accountKeys : parseLegacyOwnAccounts(legacyOwnAccounts),
      rules: repository.all('rules'),
      accountNames: Object.fromEntries(repository.all('accounts').map(({ id, name }) => [id, name])),
    });
  };
  const createEmailSync = () =>
    new EmailSync({
      repository,
      settings: settingsStore.load(),
      inbox,
      classifier: createClassifier(),
      reconciler,
      reminders,
      clock: systemClock,
    });

  return {
    settingsStore,
    lock,
    exchangeRates,
    createClassifier,
    createEmailSync,
    migration: new Migration({ repository, settingsStore, inbox, clock: systemClock }),
    createNotificationInbox: () => new NotificationInbox({ repository, classifier: createClassifier(), reconciler, clock: systemClock }),
    readLedger: () => new LedgerReader({ repository, settings: settingsStore.load(), clock: systemClock }).read(),
    /** Also names the columns added by a newer version. */
    ensureSheets: () => Object.keys(SHEETS).forEach((table) => repository.writeHeaders(table)),
    commandHandlers: () => ({
      ...new TransactionCommands(repository).handlers(),
      ...new LoanCommands(repository).handlers(),
      ...new AccountCommands(repository, reminders).handlers(),
      ...new PlanningCommands(repository, settingsStore).handlers(),
    }),
  };
}
