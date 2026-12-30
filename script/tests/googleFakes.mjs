/** Runs the bundled script outside Google, with in-memory versions of the services it uses. */
import vm from 'node:vm';
import { bundle } from '../build.mjs';

const BOGOTA_OFFSET_MS = 5 * 36e5;
/** Classes and constants do not become properties of the context, so the tests ask for them by name. */
const EXPORTS = [
  'SHEETS',
  'SheetRepository',
  'TransactionClassifier',
  'matchNotice',
  'IGNORED',
  'accountForApp',
  'counterpartyKey',
  'BusyError',
];

class FakeRange {
  constructor(rows, row, column, height, width) {
    Object.assign(this, { rows, row, column, height, width });
  }
  setValues(values) {
    values.forEach((cells, index) => {
      this.rows[this.row - 1 + index] = [...cells];
    });
    return this;
  }
  getValues() {
    return Array.from({ length: this.height }, (_, row) =>
      Array.from({ length: this.width }, (_, column) => this.rows[this.row - 1 + row]?.[this.column - 1 + column] ?? ''),
    );
  }
  /** Google answers with the rate, or with an error text when it has none. */
  setFormula(formula) {
    const currency = /CURRENCY:(\w{3})COP/.exec(formula)[1];
    return this.setValues([[this.quotes[currency] ?? '#N/A']]);
  }
  clearContent() {
    this.rows.splice(this.row - 1, this.height);
  }
  setFontWeight() {
    return this;
  }
  setNumberFormats() {
    return this;
  }
}

class FakeSheet {
  rows = [];
  constructor(quotes) {
    this.quotes = quotes;
  }
  getLastRow() {
    return this.rows.length;
  }
  setFrozenRows() {}
  deleteRow(row) {
    this.rows.splice(row - 1, 1);
  }
  getRange(row, column, height, width) {
    return Object.assign(new FakeRange(this.rows, row, column, height, width), { quotes: this.quotes });
  }
}

function formatDate(date, _zone, pattern) {
  const local = new Date(date.getTime() - BOGOTA_OFFSET_MS).toISOString();
  return pattern.includes('HH') ? local.slice(0, 16).replace('T', ' ') : local.slice(0, 10);
}

export function createGoogle(emails = {}) {
  const sheets = {};
  /** Pesos for one unit of a currency, as Google Finance would answer. */
  const quotes = {};
  const properties = {};
  const events = {};
  const triggers = [];
  const lock = { isBusy: false };
  let sequence = 0;
  const services = {
    console: { log() {}, warn() {}, error() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (name) => sheets[name] ?? null,
        insertSheet: (name) => (sheets[name] = new FakeSheet(quotes)),
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => properties[key] ?? null,
        setProperty: (key, value) => {
          properties[key] = value;
        },
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: (trigger) => triggers.splice(triggers.indexOf(trigger), 1),
      newTrigger: (name) => ({
        timeBased: () => ({ everyMinutes: () => ({ create: () => triggers.push({ getHandlerFunction: () => name }) }) }),
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => !lock.isBusy, releaseLock() {} }) },
    Utilities: {
      getUuid: () => `uuid-${++sequence}`,
      formatDate,
      base64DecodeWebSafe: (value) => Buffer.from(value, 'base64url'),
      newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (content) => ({ setMimeType: () => JSON.parse(content) }) },
    Calendar: {
      Events: {
        insert: (event) => {
          events[++sequence] = event;
          return { id: String(sequence) };
        },
        remove: (_calendar, id) => {
          delete events[id];
        },
      },
    },
    Gmail: {
      Users: { Messages: { list: () => ({ messages: Object.keys(emails).map((id) => ({ id })) }), get: (_user, id) => emails[id] } },
    },
  };
  const script = vm.createContext(services);
  vm.runInContext(`${bundle()}\nglobalThis.exported = { ${EXPORTS.join(', ')} };`, script);
  const repository = new script.exported.SheetRepository(services.SpreadsheetApp.getActiveSpreadsheet());
  return { script, emails, sheets, quotes, properties, events, triggers, lock, repository };
}

const encode = (content) => Buffer.from(content).toString('base64url');

/** A Gmail message with a useless plain part and the real text in the HTML part. */
export function anEmail({ from, content, subject = 'Alertas', signedBy }) {
  return {
    internalDate: String(Date.now()),
    payload: {
      mimeType: 'multipart/mixed',
      headers: [
        { name: 'From', value: `Banco <${from}>` },
        { name: 'Subject', value: subject },
        { name: 'Authentication-Results', value: `mx.google.com; dkim=pass header.i=@${signedBy}` },
      ],
      parts: [
        { mimeType: 'text/plain', body: { data: encode('solo un aviso legal') } },
        { mimeType: 'text/html', body: { data: [...Buffer.from(content)] } },
      ],
    },
  };
}

/** Bogotá wall-clock time, some minutes from now: "2026-12-30 10:45". */
export const moment = (minutesFromNow = 0) => formatDate(new Date(Date.now() + minutesFromNow * 6e4), '', 'yyyy-MM-dd HH:mm');

/** Replaces WHEN with the way Bancolombia writes dates. */
export function aBancolombiaEmail(content, minutesFromNow = 0) {
  const [date, time] = moment(minutesFromNow).split(' ');
  const when = `el ${date.split('-').reverse().join('/')} a las ${time}`;
  return anEmail({
    from: 'alertas@ayn.notificacionesbancolombia.com',
    content: `Bancolombia: ${content.replace('WHEN', when)}. ¿Dudas?`,
    signedBy: 'notificacionesbancolombia.com',
  });
}

const toPlain = (value) => JSON.parse(JSON.stringify(value));

/** An installed script and shortcuts to call its web app. */
export function installScript({ emails = {}, ownNames = 'Ana Ruiz', accountKeys = [] } = {}) {
  const google = createGoogle(emails);
  const { script, properties, repository } = google;
  script.install();
  const setting = repository.find('settings', (item) => item.key === 'misNombres');
  repository.update('settings', { ...setting, value: ownNames });
  repository.append('accountKeys', accountKeys);
  const post = (payload) => script.doPost({ postData: { contents: JSON.stringify(payload) } });
  const request = (payload) => post({ token: properties.TOKEN, ...payload });
  return {
    ...google,
    post,
    request,
    /** Runs an action and returns the ledger, or throws the message the app would show. */
    run(payload) {
      const response = request(payload);
      if (!response.ok) throw new Error(response.error);
      return toPlain(response.data);
    },
    notify: (app, body) => post({ accion: 'notificacion', token: properties.TOKEN_NOTIF, cuenta: app, titulo: '', texto: body }).result,
    transactions: () => toPlain(repository.all('transactions')),
  };
}
