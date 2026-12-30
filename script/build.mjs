/** Joins the sources into dist/Code.gs: Apps Script has no modules, and one file is easy to paste in its editor. */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/** Constants are evaluated while loading, so each file goes after the ones it uses at that moment. */
const FILES = [
  'core/constants',
  'sheet/schema',
  'sheet/SheetRepository',
  'sheet/SettingsStore',
  'parsing/text',
  'parsing/results',
  'parsing/bancolombia',
  'parsing/davibank',
  'parsing/nequi',
  'parsing/lulo',
  'parsing/emailParser',
  'transactions/counterparty',
  'parsing/notificationParser',
  'parsing/senderVerification',
  'transactions/direction',
  'transactions/TransactionClassifier',
  'transactions/TransactionReconciler',
  'services/ScriptLock',
  'services/GmailInbox',
  'services/PaymentReminders',
  'services/EmailSync',
  'services/NotificationInbox',
  'services/ExchangeRates',
  'services/LedgerReader',
  'services/Migration',
  'api/validation',
  'api/Lookup',
  'api/LoanLinks',
  'api/TransactionCommands',
  'api/LoanCommands',
  'api/AccountCommands',
  'api/PlanningCommands',
  'api/ApiController',
  'core/container',
  'main',
];

const root = new URL('.', import.meta.url);
export const bundle = () =>
  FILES.map((file) => `// ===== ${file}.js =====\n${readFileSync(new URL(`src/${file}.js`, root), 'utf8')}`).join('\n');

if (process.argv[1] === new URL(import.meta.url).pathname) {
  mkdirSync(new URL('dist/', root), { recursive: true });
  writeFileSync(new URL('dist/Code.gs', root), bundle());
  copyFileSync(new URL('src/appsscript.json', root), new URL('dist/appsscript.json', root));
  console.log('script/dist/Code.gs is ready');
}
