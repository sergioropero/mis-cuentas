/**
 * Functions to run from the Apps Script editor, and the web app. The editor and the triggers only see
 * `function` declarations, so these are not arrow functions.
 *   install()          first use, and after updating the code
 *   migrate()          upgrades a version 1 sheet; make a copy before
 *   loadHistory()      reads the last 90 days
 *   showConnection()   prints the tokens for the app and for Shortcuts
 */
const SYNC_MINUTES = 15;
const RECENT_DAYS = 7;
const HISTORY_LOAD_DAYS = 90;
/** Names of the scheduled function in this version and the previous one. */
const SYNC_FUNCTIONS = ['syncRecentEmails', 'sincronizar'];

function install() {
  const { ensureSheets, settingsStore, migration, exchangeRates } = createContainer();
  const isNewSheet = !SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.transactions.name);
  ensureSheets();
  if (isNewSheet) {
    [
      [SETTING.OWN_NAMES, ''],
      [SETTING.FORWARDING_EMAIL, ''],
      [SETTING.VERIFY_SENDER, YES],
      [SETTING.VERSION, DATA_VERSION],
    ].forEach(([key, value]) => settingsStore.save(key, value));
    migration.seed();
  }
  exchangeRates.refresh();
  ensureTokens();
  scheduleSync();
  console.log('Ready. Fill in the Config tab and run loadHistory().');
}

function migrate() {
  const { lock, migration, createClassifier } = createContainer();
  const result = lock.run(() => migration.run(createClassifier));
  if (result.status === 'incomplete') console.log('Some transactions are left. Run migrate() again.');
  else {
    scheduleSync();
    console.log(
      result.status === 'alreadyDone'
        ? 'The sheet is already up to date.'
        : `Done.\n${result.totals}\nOwn transfers with unknown direction: ${result.unknownDirection}`,
    );
  }
  return result;
}

function loadHistory() {
  return syncEmails(HISTORY_LOAD_DAYS);
}

function syncRecentEmails() {
  return syncEmails(RECENT_DAYS);
}

function syncEmails(days, prepare = () => {}) {
  const { lock, settingsStore, exchangeRates, createEmailSync } = createContainer();
  return lock.run(() => {
    ensure(settingsStore.isCurrentVersion(), 'Falta ejecutar migrate() en el script');
    exchangeRates.refresh();
    const emailSync = createEmailSync();
    prepare(emailSync);
    return emailSync.run(days);
  });
}

/** Run them after teaching the parsers a new format. */
function rereadIgnoredEmails() {
  return syncEmails(HISTORY_LOAD_DAYS, (emailSync) => emailSync.forgetIgnoredEmails());
}

function rereadReviewItems() {
  return syncEmails(HISTORY_LOAD_DAYS, (emailSync) => emailSync.forgetReviewItems());
}

function scheduleSync() {
  ScriptApp.getProjectTriggers()
    .filter((trigger) => SYNC_FUNCTIONS.includes(trigger.getHandlerFunction()))
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger(SYNC_FUNCTIONS[0]).timeBased().everyMinutes(SYNC_MINUTES).create();
}

const createToken = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');

function ensureTokens() {
  const properties = PropertiesService.getScriptProperties();
  Object.values(TOKEN)
    .filter((name) => !properties.getProperty(name))
    .forEach((name) => properties.setProperty(name, createToken()));
}

/** Use them if a token may have leaked. The app or the automation has to be connected again. */
function renewAppToken() {
  return PropertiesService.getScriptProperties().setProperty(TOKEN.APP, createToken());
}

function renewNotificationToken() {
  return PropertiesService.getScriptProperties().setProperty(TOKEN.NOTIFICATIONS, createToken());
}

function showConnection() {
  ensureTokens();
  const properties = PropertiesService.getScriptProperties();
  console.log(
    `URL: Deploy > Manage deployments (ends in /exec)\nApp token: ${properties.getProperty(TOKEN.APP)}\nShortcuts token: ${properties.getProperty(TOKEN.NOTIFICATIONS)}`,
  );
}

const respond = (content) => ContentService.createTextOutput(JSON.stringify(content)).setMimeType(ContentService.MimeType.JSON);

function doGet() {
  return respond({ ok: true, app: 'mis-cuentas', version: Number(DATA_VERSION) });
}

function doPost(event) {
  try {
    const container = createContainer();
    const controller = new ApiController({
      tokens: PropertiesService.getScriptProperties(),
      lock: container.lock,
      isReady: () => container.settingsStore.isCurrentVersion(),
      receiveNotification: (request) => container.createNotificationInbox().receive(request),
      syncEmails: syncRecentEmails,
      commandHandlers: container.commandHandlers(),
      readLedger: container.readLedger,
    });
    return respond(controller.handle(JSON.parse(event.postData.contents)));
  } catch (error) {
    console.error(error);
    return respond(ApiController.failure(error.message, error instanceof BusyError ? 'busy' : 'rejected'));
  }
}
