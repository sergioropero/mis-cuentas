/** Emails and notifications that report the same money, in any order. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aBancolombiaEmail, anEmail, installScript, moment } from './googleFakes.mjs';

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const ACCOUNT_KEYS = [
  { value: '@300', kind: 'key', accountId: 'Nequi' },
  { value: '300', kind: 'key', accountId: 'Bancolombia' },
  { value: '777', kind: 'accountNumber', accountId: 'Nequi' },
];
const install = (emails = {}) => installScript({ emails, accountKeys: ACCOUNT_KEYS });

const ownTransferEmail = (amount, key = '@300') =>
  aBancolombiaEmail(`ANA, transferiste $${amount}.00 a la llave ${key} desde tu cuenta *0000 a ANA RUIZ WHEN`);
function nequiReceivedEmail(amount) {
  const [date, time] = moment().split(' ');
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minutes] = time.split(':');
  const clock = `${hour % 12 || 12}:${minutes} ${hour < 12 ? 'am' : 'pm'}`;
  return anEmail({
    from: 'notificaciones@nequi.com.co',
    subject: '¡Recibiste plata!',
    signedBy: 'nequi.com.co',
    content: `¡Hola! Recibiste ${amount} de ANA MARIA RUIZ el ${day} de ${MONTHS[month - 1]} de ${year} a las ${clock}, desde`,
  });
}

test('reads the emails once, sends the rest to review and reminds the card payment', () => {
  const dueDate = new Date(Date.now() + 9 * 864e5);
  const purchase = (signedBy) =>
    anEmail({
      from: 'a@ayn.notificacionesbancolombia.com',
      signedBy,
      content: 'Bancolombia: Compraste COP20.700,00 en =TIENDA con tu T.Cred *0000, el 02/12/2026 a las 10:41. Si',
    });
  const statement = anEmail({
    from: 'extractos@extractos.davivienda.com',
    signedBy: 'extractos.davivienda.com',
    content: `<p>Fecha de corte</p><p>18 dic. 2026</p><p>Valor pago total a la fecha de corte</p><p>8.631.499</p><p>Fecha de pago</p><p>${dueDate.getUTCDate()} ${MONTHS[dueDate.getUTCMonth()].slice(0, 3)}. ${dueDate.getUTCFullYear()}</p><p>Valor de tu pago mínimo</p><p>5.568.541</p>`,
  });
  const bank = 'notificacionesbancolombia.com';
  const app = install({
    forged: purchase('estafa.com'),
    b: purchase(bank),
    d: purchase(bank),
    e: statement,
    unknown: aBancolombiaEmail('algo nuevo'),
  });

  const result = app.script.loadHistory();
  assert.deepEqual([result.added, result.toReview], [2, 2]);
  assert.equal(app.script.syncRecentEmails().added, 0);
  assert.equal(app.sheets.Movimientos.rows[1][6], "'=TIENDA", 'a shop name must not run as a formula');
  assert.equal(Object.keys(app.events).length, 1);

  app.run({ action: 'updateStatement', id: 'e', paid: true });
  assert.equal(Object.keys(app.events).length, 0, 'paying cancels the reminder');
});

test('reads ignored emails again without repeating what is saved', () => {
  const app = install({ a: ownTransferEmail(1000), b: ownTransferEmail(2000) });
  app.script.syncRecentEmails();
  app.sheets.Movimientos.rows.splice(1, 1);
  app.repository.append('processedMarks', [{ id: 'par-z' }]);
  app.script.rereadIgnoredEmails();
  assert.equal(app.transactions().length, 2);
  assert.ok(app.repository.findById('processedMarks', 'par-z'));
});

test('reads the emails to review again, and keeps the notifications', () => {
  const app = install({ a: aBancolombiaEmail('algo nuevo') });
  app.notify('Nequi', 'Movimos $5.000 de tu bolsillo');
  app.script.syncRecentEmails();
  app.emails.a = ownTransferEmail(1000);
  app.script.rereadReviewItems();
  assert.equal(app.transactions().length, 1);
  assert.deepEqual(
    app.repository.all('reviewItems').map((item) => item.sender),
    ['Nequi'],
  );
});

test('an own transfer reported three times is one transaction, in any order', () => {
  const steps = {
    B: (app) => {
      app.emails.b = ownTransferEmail(1000);
      app.script.syncRecentEmails();
    },
    N: (app) => {
      app.emails.n = nequiReceivedEmail('1.000');
      app.script.syncRecentEmails();
    },
    A: (app) => app.notify('Nequi', 'Te enviaron $1.000. Entra a tu app y revisa tu saldo.'),
  };
  for (const order of ['BNA', 'BAN', 'NBA', 'NAB', 'ABN', 'ANB']) {
    const app = install();
    for (const step of order) steps[step](app);
    const [transaction, ...others] = app.transactions();
    assert.equal(others.length, 0, order);
    assert.deepEqual(
      [transaction.type, transaction.fromAccountId, transaction.toAccountId, transaction.category],
      ['ownTransfer', 'Bancolombia', 'Nequi', ''],
      order,
    );
    app.script.rereadIgnoredEmails();
    assert.equal(app.transactions().length, 1, `${order} after reading again`);
  }
});

test('a transfer that Nequi never reports still enters Nequi', () => {
  const app = install({ x: aBancolombiaEmail('Transferiste $5000.00 desde tu cuenta *0000 a la cuenta *777 WHEN') });
  app.script.syncRecentEmails();
  const [transaction] = app.transactions();
  assert.deepEqual(
    [transaction.type, transaction.fromAccountId, transaction.toAccountId, transaction.counterparty],
    ['ownTransfer', 'Bancolombia', 'Nequi', 'A mi Nequi'],
  );
});

test('two equal own transfers stay as two', () => {
  const app = install({ b1: ownTransferEmail(2000), b2: ownTransferEmail(2000) });
  app.script.syncRecentEmails();
  app.notify('Nequi', 'Te enviaron $2.000.');
  app.notify('Nequi', 'Te enviaron $2.000.');
  assert.equal(app.transactions().length, 2);
  app.notify('Nequi', 'Te enviaron $2.000.');
  assert.equal(app.transactions().length, 3);
});

test('two equal payments stay as two, and each email joins one', () => {
  const app = install();
  const payment = (amount) => aBancolombiaEmail(`Transferiste $${amount}.00 desde tu cuenta *0000 a la cuenta *12${amount} WHEN`);
  assert.equal(app.notify('Bancolombia', 'Enviaste $7.000 a Laura'), 'saved');
  assert.equal(app.notify('Bancolombia', 'Enviaste $7.000 a Laura'), 'saved');
  app.emails.a = payment(7000);
  app.script.syncRecentEmails();
  assert.equal(app.transactions().length, 2);
  app.emails.b = payment(9000);
  app.script.syncRecentEmails();
  assert.equal(app.notify('Bancolombia', 'Enviaste $9.000 a Laura'), 'duplicate');
  assert.equal(app.notify('Bancolombia', 'Enviaste $9.000 a Laura'), 'saved');
  assert.equal(app.transactions().length, 4);
});

test('money from someone else is not confused with an own transfer', () => {
  const app = install();
  app.notify('Nequi', 'Recibiste $3.000 de Laura Pérez');
  app.emails.b = ownTransferEmail(3000);
  app.script.syncRecentEmails();
  assert.deepEqual(
    app
      .transactions()
      .map((transaction) => transaction.type)
      .sort(),
    ['income', 'ownTransfer'],
  );
});

test('a correction survives the email that arrives later', () => {
  const app = install();
  app.notify('Bancolombia', 'Enviaste $1.000 a Ana Ruiz');
  const [{ id }] = app.transactions();
  app.run({ action: 'saveLoan', id: 'loan-00000001', transactionId: id, person: 'Ana la vecina' });
  app.emails.b = ownTransferEmail(1000);
  app.script.syncRecentEmails();
  assert.deepEqual(
    app.transactions().map((transaction) => [transaction.id, transaction.type]),
    [[id, 'loan']],
  );
});

test('verification codes are never stored', () => {
  const app = install();
  const before = JSON.stringify(app.sheets);
  assert.equal(app.notify('Nequi', 'Tu código es 998877 para pagar $5.000'), 'ignored');
  assert.equal(JSON.stringify(app.sheets), before);
});
