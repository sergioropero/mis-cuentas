/** Formats are real; names, amounts and accounts are made up. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGoogle } from './googleFakes.mjs';

const { script } = createGoogle();
const { IGNORED, accountForApp } = script.exported;
const BANCOLOMBIA = 'alertasynotificaciones@ayn.notificacionesbancolombia.com';
const DAVIBANK = 'davibankinforma@davibank.com';
const NEQUI = 'notificaciones@nequi.com.co';

const read = (from, content, { subject = 'Alertas y Notificaciones', attachmentNames = [], forwardingEmail = '' } = {}) =>
  script.parseEmail({ from, subject, bodies: [content], receivedAt: '2026-12-29 09:00', attachmentNames, forwardingEmail });
function assertNotice(notice, expected) {
  assert.ok(notice, 'the notice was not recognized');
  for (const [field, value] of Object.entries(expected)) assert.equal(notice[field], value, field);
}
const cases = (title, from, examples) =>
  examples.forEach(([content, expected, options]) =>
    test(`${title}: ${content.slice(0, 60)}`, () => assertNotice(read(from, content, options), expected)),
  );

test('reads amounts in every format the banks use', () => {
  const amounts = {
    '44.900,00': 44900,
    '12,450.00': 12450,
    '340000.00': 340000,
    '23,000': 23000,
    '5,299,000': 5299000,
    '78.000': 78000,
    3000000: 3000000,
    '20,00': 20,
    '8.631.499': 8631499,
  };
  for (const [text, amount] of Object.entries(amounts)) assert.equal(script.parseAmount(text), amount, text);
});

cases('Bancolombia', BANCOLOMBIA, [
  [
    'Bancolombia: Compraste COP20.700,00 en KSK*TIENDA con tu T.Cred *0000, el 02/11/2026 a las 10:41. Si',
    { type: 'purchase', accountId: 'TC Bancolombia', amount: 20700, counterparty: 'KSK*TIENDA', date: '2026-11-02 10:41' },
  ],
  [
    'Bancolombia: Compraste USD20,00 en ANTHROPIC* CLAUDE SU, el 31/10/2026 a las 21:56. Esta compra esta asociada a T.Cred *0000. Si',
    { accountId: 'TC Bancolombia', currency: 'USD', amount: 20 },
  ],
  ['Bancolombia: Compraste COP35.250,00 en TIENDA con tu T.Deb *0000, el 18/07/2026 a las 19:50. Si', { accountId: 'Bancolombia' }],
  [
    'Bancolombia: tu compra en COMERCIO Bo por COP5.299.000,00 no fue exitosa, el cupo de tu T.Credito *0000 no se afecto. 10:35.17/12/2026.¿Dudas?',
    { status: 'rejected', amount: 5299000, date: '2026-12-17 10:35' },
  ],
  [
    '| *Bancolombia: NOMBRE APELLIDO pagaste $95,000.00 por codigo QR desde tu cuenta *0000 a la llave 0011 el 29/12/2026 a las 08:45. Con',
    { type: 'purchase', amount: 95000, destination: '0011' },
  ],
  [
    'Bancolombia: Pagaste $8631499.00 a PAGOS ELECTRONICOS DAVIBANK desde tu producto 0000 el 24/12/2026 15:25:38. ¿Dudas?',
    { type: 'cardPayment', destination: 'TC Davibank', amount: 8631499 },
  ],
  [
    'Bancolombia: Pagaste $522400.00 a APORTES EN LINEA desde tu producto 0000 el 23/12/2026 10:24:29.',
    { type: 'purchase', counterparty: 'APORTES EN LINEA' },
  ],
  [
    'Bancolombia: NOMBRE, transferiste $180,000.00 a la llave 3000000000 desde tu cuenta *0000 a PERSONA UNO el 02/12/26 a las 14:49. Con',
    { type: 'sent', counterparty: 'PERSONA UNO', date: '2026-12-02 14:49' },
  ],
  [
    'Bancolombia: Transferiste $20000.00 desde tu cuenta *0000 a la cuenta *123 el 29/10/26 a las 15:31. ¿',
    { type: 'sent', destination: '123' },
  ],
  [
    'Bancolombia: Transferiste $20000.00 desde tu cuenta 0000 a la cuenta * 123 el 29/10/26 a las 15:31. ¿',
    { type: 'sent', destination: '123' },
  ],
  [
    'Bancolombia: Transferiste $66000.00 por QR desde tu cuenta 0000 a la cuenta 8000, el 2026/04/17 21:52. ¿Dudas?',
    { type: 'sent', amount: 66000, counterparty: 'QR 8000', date: '2026-04-17 21:52' },
  ],
  [
    'Bancolombia: NOMBRE, recibiste una transferencia de PERSONA DOS por $12,450.00 en tu cuenta *0000 conectada a la llave 300 el 29/12/26 a las 19:32. Con',
    { type: 'income', amount: 12450, counterparty: 'PERSONA DOS' },
  ],
  [
    'Bancolombia: Recibiste una transferencia por $3000000 de PERSONA en tu cuenta **0000, el 07/11/2026 a las 19:48. Si',
    { type: 'income', amount: 3000000 },
  ],
  [
    'Bancolombia: Recibiste un pago de Nomina de EMPRESA por $2760000.00 en tu cuenta de Ahorros el 30/11/2026 a las 11:53. Si',
    { type: 'income', category: 'Nómina' },
  ],
  [
    'Bancolombia: Recibiste un pago por $4,500,000.00 de CLIENTE a tu cuenta AHORROS, el 10:33 a las 03/11/2026. ¿Tienes',
    { date: '2026-11-03 10:33' },
  ],
  [
    'Bancolombia: Retiraste $500.000,00 en CAJERO1 de tu T.Deb **0000 el 18/07/2026 a las 18:19. Si',
    { type: 'withdrawal', amount: 500000, counterparty: 'Cajero CAJERO1' },
  ],
]);
cases('Bancolombia, .com.co', `${BANCOLOMBIA}.co`, [
  [
    'Bancolombia: Transferiste $100000.00 por Boton Bancolombia a EMPRESA SAS desde producto *0000. 26/04/2025 12:04:23 ¿Dudas?',
    { type: 'purchase', counterparty: 'EMPRESA SAS', date: '2025-04-26 12:04' },
  ],
  [
    'Bancolombia: Retiraste $100000 en nuestro corresponsal BARRIO UNO 2 en CIUDAD, el 03/06/25 a las 10:48. Si',
    { type: 'withdrawal', amount: 100000, counterparty: 'Corresponsal BARRIO UNO 2 en CIUDAD' },
  ],
]);

const DAVIBANK_STATEMENT =
  '<td><p>Fecha de corte</p><p>18 dic. 2026</p></td><td><p>Valor pago total a la fecha de corte</p><p>8.631.499</p></td><td><p>Fecha de pago</p><p>06 ene. 2027</p></td><td><p>Valor de tu pago mínimo</p><p>5.568.541</p></td>';
const statement = { kind: 'statement', cutoffDate: '2026-12-18', dueDate: '2027-01-06', total: 8631499, minimum: 5568541 };
cases('Davibank', DAVIBANK, [
  [
    '<p>transacción o compra recurrente:</p><td>Comercio</td><td>DLO*help.hbomax.com</td><tr>Monto 23,900</tr> Fecha 2026/12/23 Hora 18:32:07 Si',
    { accountId: 'TC Davibank', amount: 23900, date: '2026-12-23 18:32' },
  ],
  ['la siguiente inscripción: Comercio OPENAI Fecha 2026/12/23 Hora 14:05:26', { kind: 'ignored' }],
]);
cases('Davibank statement', 'extractos@extractos.davivienda.com', [[DAVIBANK_STATEMENT, statement]]);
cases('Davibank forwarded from Outlook', 'yo@hotmail.com', [[DAVIBANK_STATEMENT, statement, { forwardingEmail: 'yo@hotmail.com' }]]);
cases('Davibank advertising', 'comunicados@envios.davibank.com', [['Usa tus tarjetas', { kind: 'ignored' }]]);
cases('Bancolombia statement', 'x@extractos.documentosbancolombia.com', [
  ['aviso', { kind: 'statement', accountId: 'TC Bancolombia' }, { attachmentNames: ['Extracto_1_202612_TARJETA_MASTERCARD.pdf'] }],
]);

cases('Nequi', NEQUI, [
  [
    'Hiciste un pago en EMPRESA SAS por $50.000 Fecha: El 4 de diciembre de 2026 Hora: 2:17 p. m. CUS',
    { amount: 50000, date: '2026-12-04 14:17' },
    { subject: '¡Pago exitoso!' },
  ],
  [
    'Enviaste de manera exitosa 14.000 a la llave 0039 de Parque el 22 de marzo de 2026 a la 1:04 pm Revisa',
    { type: 'sent', date: '2026-03-22 13:04' },
    { subject: '¡Enviaste plata por Bre-B!' },
  ],
  [
    '¡Hola, ANA! Recibiste 1.000 de ANA MARIA RUIZ GOMEZ el 30 de diciembre de 2026 a las 10:43 am, desde el banco',
    { type: 'income', amount: 1000, counterparty: 'ANA MARIA RUIZ GOMEZ', date: '2026-12-30 10:43' },
    { subject: '¡Recibiste plata por Bre-B!' },
  ],
]);
cases('Nequi, second sender', 'somos@nequi.com.co', [
  [
    'Listo tu pago en Movistar Pagaste con Nequi tu factura por $25.390. Estado: Exitoso',
    { amount: 25390, counterparty: 'Movistar', category: 'Servicios', date: '2026-12-29 09:00' },
    { subject: 'tu pago en Movistar' },
  ],
  [
    'Lo sentimos. No hemos podido realizar el pago por PSE con Nequi Trataste de hacer un pago en EMPRESA por $50.000',
    { kind: 'ignored' },
    { subject: '¡Pago rechazado!' },
  ],
  ['Te contamos que iniciaste sesión', { kind: 'ignored' }, { subject: 'Notificación de acceso a tu Nequi' }],
]);
cases('Lulo', 'notificaciones@lulobank.com', [
  [
    'Recibiste $830000 de PERSONA Origen cuenta • 1 Fecha 31 de octubre de 2026 Hora 12:53 pm ©',
    { type: 'income', date: '2026-10-31 12:53' },
    { subject: '¡Recibiste plata por Bre-B!' },
  ],
  [
    'Realizaste una transferencia a PERSONA por $44000 Origen cuenta • 1 Llave • 300 ID. Fecha 13 de enero de 2026 Hora 6:07 pm',
    { type: 'sent', destination: '300' },
    { subject: '¡Envío con Bre-B exitoso!' },
  ],
  ['Tu código para pago PSE es: 0000', { kind: 'ignored' }, { subject: 'Verificación de seguridad' }],
]);

test('notifications: finds amount, direction and counterparty', () => {
  const notification = (body, title = '', accountId = 'Nequi') =>
    script.parseNotification({ title, body, accountId, receivedAt: '2026-12-30 09:00' });
  assertNotice(notification('Te enviaron $1.000. Entra a tu app y revisa tu saldo.', 'Te enviaron plata por Bre-B'), {
    type: 'income',
    amount: 1000,
    counterparty: 'Movimiento Nequi',
  });
  assertNotice(notification('Pagaste $25.000 en TIENDA LA 14'), { type: 'purchase', amount: 25000, counterparty: 'TIENDA LA 14' });
  assertNotice(notification('Recibiste $80.000 de Laura Pérez'), { type: 'income', counterparty: 'Laura Pérez' });
  assertNotice(notification('Laura Pérez te envió $80.000'), { type: 'income', counterparty: 'Laura Pérez' });
  assertNotice(notification('Enviaste $12.500 a Pedro Gómez. Revisa tu app'), { type: 'sent', amount: 12500, counterparty: 'Pedro Gómez' });
  assertNotice(notification('Sacaste $100.000 en un cajero'), { type: 'withdrawal', date: '2026-12-30 09:00' });
  assertNotice(notification('LAURA PEREZ te envió 100, ¡lo mejor!', 'Envío'), {
    type: 'income',
    amount: 100,
    counterparty: 'LAURA PEREZ',
  });
  assertNotice(notification('LAURA PEREZ te envió 1.250.000, ¡lo mejor!', 'Envío'), { amount: 1250000 });
  assertNotice(notification('Enviaste 20.000 a Pedro Gómez'), { type: 'sent', amount: 20000, counterparty: 'Pedro Gómez' });
  for (const body of [
    'Envío gratis en 24 horas',
    'Tu código es 123456 para pagar $20.000',
    'Tu pago por $20.000 fue rechazado',
    'Tienes un crédito preaprobado por $900.000',
  ])
    assert.equal(notification(body), IGNORED, body);
  assert.equal(notification('Recibimos tu pago por $500.000', '', 'TC Davibank'), IGNORED);
  assert.equal(notification('Movimos $5.000 de tu bolsillo'), null);
  assert.equal(notification('Ana te envió plata: 5.000'), null, 'money without a clear amount waits for review');
});

test('recognizes the app that sent the notification', () =>
  assert.deepEqual(['Nequi Colombia', 'Lulo', 'Global66', 'DAVIbank', 'Nu', 'WhatsApp', ''].map(accountForApp), [
    'Nequi',
    'Lulo',
    'Global66',
    'TC Davibank',
    'Nu',
    '',
    '',
  ]));

test('accepts only emails signed by the bank', () => {
  const isAuthentic = (header, from = BANCOLOMBIA) => script.isAuthenticSender(from, header ? [header] : []);
  assert.ok(isAuthentic('mx.google.com; dkim=pass header.i=@notificacionesbancolombia.com header.s=a; spf=pass'));
  assert.ok(isAuthentic('mx.google.com; dkim=pass header.i=@notificacionesbancolombia.com.co', `${BANCOLOMBIA}.co`));
  assert.ok(!isAuthentic('mx.google.com; dkim=pass header.i=@estafa.com; dmarc=fail'));
  assert.ok(!isAuthentic('mx.google.com; dkim=pass header.i=@xnotificacionesbancolombia.com'));
  assert.ok(!isAuthentic('otro.com; dmarc=pass'));
  assert.ok(!isAuthentic(''));
});
