/**
 * The only place that knows how the spreadsheet looks. Tabs, headers and stored values are in Spanish because
 * the owner reads them; the rest of the code uses the field names on the left.
 * Columns are read by position: new ones always go at the end.
 */
const text = (field, header) => ({ field, header, type: 'text' });
const number = (field, header) => ({ field, header, type: 'number' });
const flag = (field, header) => ({ field, header, type: 'flag' });
const choice = (field, header, labels) => ({ field, header, type: 'choice', labels });

const TRANSACTION_TYPE_LABELS = {
  purchase: 'compra',
  withdrawal: 'retiro',
  sent: 'envio',
  income: 'ingreso',
  ownTransfer: 'propia',
  cardPayment: 'pago_tc',
  loan: 'prestamo',
  loanRepayment: 'devolucion',
  cashExchange: 'cambio',
};

const SHEETS = {
  transactions: {
    name: 'Movimientos',
    columns: [
      text('id', 'id'),
      text('date', 'fecha'),
      text('accountId', 'producto'),
      choice('type', 'tipo', TRANSACTION_TYPE_LABELS),
      number('amount', 'monto'),
      text('currency', 'moneda'),
      text('counterparty', 'contraparte'),
      text('destination', 'destino'),
      text('category', 'categoria'),
      choice('status', 'estado', { ok: 'ok', rejected: 'rechazado' }),
      text('note', 'nota'),
      text('fromAccountId', 'desde'),
      text('toAccountId', 'hacia'),
      text('loanId', 'prestamo'),
      number('receivedAmount', 'entraron'),
    ],
  },
  statements: {
    name: 'Extractos',
    columns: [
      text('id', 'id'),
      text('receivedOn', 'recibido'),
      text('accountId', 'producto'),
      text('cutoffDate', 'corte'),
      text('dueDate', 'limite'),
      number('total', 'total'),
      number('minimum', 'minimo'),
      flag('paid', 'pagado'),
      text('reminderId', 'evento'),
    ],
  },
  rules: {
    name: 'Reglas',
    columns: [
      text('key', 'clave'),
      choice('type', 'tipo', TRANSACTION_TYPE_LABELS),
      text('category', 'categoria'),
      text('alias', 'nombre'),
      flag('dismissed', 'omitir'),
    ],
  },
  reviewItems: {
    name: 'Revisar',
    columns: [text('id', 'id'), text('date', 'fecha'), text('sender', 'de'), text('subject', 'asunto'), text('reason', 'motivo')],
  },
  processedMarks: { name: 'Procesados', columns: [text('id', 'id')] },
  settings: { name: 'Config', columns: [text('key', 'clave'), text('value', 'valor')] },
  accounts: {
    name: 'Cuentas',
    columns: [
      text('id', 'id'),
      text('name', 'nombre'),
      choice('kind', 'tipo', { bank: 'cuenta', card: 'tarjeta', cash: 'efectivo', investment: 'inversion' }),
      text('currency', 'moneda'),
      text('color', 'color'),
      number('order', 'orden'),
      flag('archived', 'archivada'),
      text('source', 'fuente'),
      number('cutoffDay', 'diaCorte'),
      text('maturityDate', 'vence'),
      number('expectedInterest', 'intereses'),
      choice('interestPayout', 'pagoIntereses', { atMaturity: 'final', monthly: 'mensual' }),
      text('returnAccountId', 'origen'),
      number('purchaseGoal', 'metaCompras'),
      choice('goalPeriod', 'periodoMeta', { calendarMonth: 'mes', billingCycle: 'corte' }),
    ],
  },
  accountKeys: {
    name: 'Llaves',
    columns: [text('value', 'valor'), choice('kind', 'clase', { key: 'llave', accountNumber: 'cuenta' }), text('accountId', 'cuenta')],
  },
  balances: { name: 'Saldos', columns: [text('id', 'id'), text('accountId', 'cuenta'), text('date', 'fecha'), number('amount', 'saldo')] },
  loans: {
    name: 'Prestamos',
    columns: [
      text('id', 'id'),
      text('person', 'persona'),
      number('amount', 'monto'),
      text('date', 'fecha'),
      choice('reason', 'motivo', { loan: 'prestamo', cashExchange: 'cambio' }),
      text('transactionId', 'movimiento'),
      flag('closed', 'cerrado'),
    ],
  },
  subscriptions: {
    name: 'Suscripciones',
    columns: [
      text('id', 'id'),
      text('key', 'clave'),
      text('name', 'nombre'),
      number('amount', 'monto'),
      text('currency', 'moneda'),
      number('day', 'dia'),
      text('accountId', 'cuenta'),
      choice('status', 'estado', { active: 'activa', cancelled: 'cancelada', dismissed: 'descartada' }),
    ],
  },
  categories: { name: 'Categorias', columns: [text('name', 'nombre'), text('icon', 'icono'), number('order', 'orden')] },
  rates: { name: 'Tasas', columns: [text('date', 'fecha'), text('currency', 'moneda'), number('pesos', 'pesos')] },
  budgets: { name: 'Presupuestos', columns: [text('category', 'categoria'), text('startMonth', 'desdeMes'), number('limit', 'tope')] },
};

const YES = 'SI';
const FORMULA_START = /^[=+\-@]/;

/** Converts one cell between what the sheet stores and what the code uses. */
const CELL_CODECS = {
  text: {
    decode: (cell) => String(cell).replace(/^'(?=[=+\-@])/, ''),
    // A shop called "=FORMULA()" must not run in the spreadsheet.
    encode: (value) => (FORMULA_START.test(value ?? '') ? `'${value}` : String(value ?? '')),
  },
  number: { decode: (cell) => (cell === '' ? null : Number(cell)), encode: (value) => value ?? '' },
  flag: { decode: (cell) => String(cell).toUpperCase() === YES, encode: (value) => (value ? YES : '') },
  choice: {
    decode: (cell, { labels }) => Object.keys(labels).find((key) => labels[key] === String(cell)) ?? '',
    encode: (value, { labels }) => labels[value] ?? '',
  },
};
