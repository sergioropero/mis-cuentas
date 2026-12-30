import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aBancolombiaEmail, anEmail, createGoogle } from './googleFakes.mjs';

const VERSION_1_HEADERS = {
  Movimientos: ['id', 'fecha', 'producto', 'tipo', 'monto', 'moneda', 'contraparte', 'destino', 'categoria', 'estado', 'nota'],
  Reglas: ['clave', 'tipo', 'categoria'],
  Config: ['clave', 'valor'],
  Procesados: ['id'],
  Extractos: ['id', 'recibido', 'producto', 'corte', 'limite', 'total', 'minimo', 'pagado', 'evento'],
  Revisar: ['id', 'fecha', 'de', 'asunto', 'motivo'],
};

function aVersion1Sheet() {
  const google = createGoogle({
    s1: aBancolombiaEmail('ANA, transferiste $1000.00 a la llave @300 desde tu cuenta *0000 a ANA RUIZ WHEN'),
    e1: anEmail({
      from: 'notificaciones@nequi.com.co',
      signedBy: 'nequi.com.co',
      subject: '¡Recibiste plata!',
      content: 'Recibiste 4.000 de ANA MARIA RUIZ el 1 de diciembre de 2026 a las 10:00 am, desde',
    }),
  });
  const spreadsheet = google.script.SpreadsheetApp.getActiveSpreadsheet();
  for (const [name, headers] of Object.entries(VERSION_1_HEADERS)) spreadsheet.insertSheet(name).rows.push(headers);
  const addRow = (id, account, type, amount, counterparty, destination = '', category = '') =>
    google.sheets.Movimientos.rows.push([
      id,
      '2026-12-01 10:00',
      account,
      type,
      amount,
      'COP',
      counterparty,
      destination,
      category,
      'ok',
      'mi nota',
    ]);
  addRow('s1', 'Bancolombia', 'propia', 1000, 'ANA RUIZ', '@300');
  addRow('e1', 'Nequi', 'propia', 4000, 'ANA MARIA RUIZ');
  addRow('notif-9', 'Nequi', 'propia', 500, 'Movimiento Nequi');
  addRow('c', 'TC Davibank', 'compra', 23900, 'TIENDA', '', 'Mercado');
  addRow('p', 'Bancolombia', 'pago_tc', 90000, 'DAVIBANK', 'TC Davibank');
  addRow('r', 'Bancolombia', 'retiro', 50000, 'Cajero', '', 'Efectivo');
  google.sheets.Config.rows.push(['misNombres', 'Ana Ruiz'], ['misCuentas', '300=Bancolombia, @300=Nequi, cuenta 300=Nequi']);
  google.script.ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(15).create();
  return google;
}

test('keeps everything, finds where the money went and can be repeated', () => {
  const { script, sheets, repository, triggers } = aVersion1Sheet();
  assert.throws(() => script.syncRecentEmails(), /migrate/);

  const result = script.migrate();
  assert.deepEqual([result.status, result.unknownDirection], ['done', 1]);
  const transactions = repository.all('transactions');
  assert.deepEqual(
    transactions.map(({ id, fromAccountId, toAccountId }) => [id, fromAccountId, toAccountId].join('|')),
    ['s1|Bancolombia|Nequi', 'e1||Nequi', 'notif-9||', 'c|TC Davibank|', 'p|Bancolombia|TC Davibank', 'r|Bancolombia|Efectivo'],
  );
  assert.ok(transactions.every((transaction) => transaction.note === 'mi nota'));
  assert.equal(repository.all('accountKeys').length, 3);
  assert.equal(sheets.Movimientos.rows[0].length, 15);
  assert.deepEqual(
    triggers.map((trigger) => trigger.getHandlerFunction()),
    ['syncRecentEmails'],
    'the old schedule is replaced',
  );

  const snapshot = JSON.stringify(sheets);
  assert.equal(script.migrate().status, 'alreadyDone');
  assert.equal(JSON.stringify(sheets), snapshot);
});
