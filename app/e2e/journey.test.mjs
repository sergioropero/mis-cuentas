/**
 * The built app, in a phone-sized Chrome, against the real script running in memory.
 * Run `npm run build` first. CHROME points to the browser when it is not in the usual place.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { aBancolombiaEmail, installScript } from '../../script/tests/googleFakes.mjs';

const SCRIPT_URL = 'https://script.google.com/macros/s/TEST_123/exec';
const PORT = 4199;
const APP_URL = `http://127.0.0.1:${PORT}/`;

const script = installScript({ accountKeys: [{ value: '@300', kind: 'key', accountId: 'Nequi' }] });
const signal = { isOn: true };
const errors = [];
let server;
let browser;
let context;
let page;

const button = (name) => page.getByRole('button', { name });
const isVisible = (text) => page.getByText(text).first().waitFor({ state: 'visible', timeout: 6000 });
const isGone = (text) => page.getByText(text).first().waitFor({ state: 'hidden', timeout: 6000 });
const goTo = (path) =>
  page.evaluate((hash) => {
    window.location.hash = hash;
  }, path);
const sheet = (table) => script.repository.all(table);
async function eventually(check) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (check()) return;
    await page.waitForTimeout(100);
  }
  assert.fail(`Never happened: ${check}`);
}
async function alertSays(text) {
  await page.getByRole('alert').filter({ hasText: text }).waitFor();
}

/** Answers what the app asks Google, or fails as a phone without signal. */
function answerAsGoogle(route) {
  if (!signal.isOn) return route.abort('internetdisconnected');
  const answer = script.post(JSON.parse(route.request().postData()));
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(answer),
  });
}

before(async () => {
  script.properties.TOKEN = 'test-token';
  server = await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
  browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
  context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  });
  await context.route('https://script.google.com/**', answerAsGoogle);
  page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && !message.text().includes('ERR_INTERNET') && errors.push(message.text()));
  await page.goto(APP_URL);
});
after(async () => {
  await browser?.close();
  await server?.close();
});

test('connects, after a wrong address and a wrong token', async () => {
  await button('Conectar mi hoja').click();
  await page.getByLabel('Dirección').fill('https://evil.com/exec');
  await page.getByLabel('Token').fill('x');
  await button('Conectar').click();
  await alertSays('termina en /exec');
  await page.getByLabel('Dirección').fill(SCRIPT_URL);
  await button('Conectar').click();
  await alertSays('Token incorrecto');
  await page.getByLabel('Token').fill('test-token');
  await button('Conectar').click();
  await isVisible('Escribe lo que tienes hoy');
});

test('writes the balances', async () => {
  const write = async (account, field, amount, save) => {
    await goTo(`/accounts/${account}/balance`);
    await page.getByLabel(field).fill(String(amount));
    await button(save).click();
  };
  await write('Bancolombia', 'Saldo de hoy', 1000000, 'Guardar saldo');
  await write('Nequi', 'Saldo de hoy', 200000, 'Guardar saldo');
  await write('Efectivo', 'Efectivo que tienes', 50000, 'Guardar conteo');
  await goTo('/');
  await isVisible('$1.250.000');
  await isVisible('Falta el saldo de 4 cuentas');
});

test('an own transfer reported by the bank does not change the total', async () => {
  await eventually(() => sheet('balances').length === 3);
  await page.waitForTimeout(60500 - (Date.now() % 60000)); // Balances count what happens from the next minute on.
  script.emails.transfer = aBancolombiaEmail('ANA, transferiste $100,000.00 a la llave @300 desde tu cuenta *0000 a ANA RUIZ WHEN');
  await button('Actualizado').click();
  await isVisible('De Bancolombia a Nequi');
  await isVisible('$1.250.000');
});

test('without signal, an expense is saved, shown as pending and survives a reload', async () => {
  signal.isOn = false;
  await page.getByRole('link', { name: 'Agregar' }).click();
  await page.getByLabel('Monto').fill('12000');
  assert.equal(await page.getByLabel('Monto').inputValue(), '12.000');
  await page.getByLabel('Descripción').fill('Café');
  await page.getByRole('combobox', { name: 'Cuenta' }).selectOption('Nequi');
  await page.getByRole('radio', { name: 'Restaurantes' }).check();
  await button('Guardar gasto').click();
  await isVisible('Restaurantes, Nequi, pendiente');
  await isVisible('$1.238.000');
  await page.reload();
  await isVisible('Restaurantes, Nequi, pendiente');
  await isVisible('1 cambio por enviar');
  assert.equal(sheet('transactions').length, 1);
});

test('with signal again, it is sent once', async () => {
  signal.isOn = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await isGone('pendiente');
  assert.equal(sheet('transactions').filter(({ counterparty }) => counterparty === 'Café').length, 1);
});

test('changes a category and remembers it', async () => {
  await page.getByText('Café').click();
  await page.getByRole('combobox', { name: 'Categoría' }).selectOption('Mercado');
  await page.getByLabel('Usar siempre').check();
  await page.getByLabel('Nombre propio').fill('Tinto de la esquina');
  await button('Guardar').click();
  await isVisible('Tinto de la esquina');
  await eventually(() => sheet('rules')[0]?.alias === 'Tinto de la esquina');
});

test('invests, and closes the investment with its returns', async () => {
  await goTo('/accounts/new');
  await page.getByRole('radio', { name: 'Inversión' }).check();
  await page.getByLabel('Nombre').fill('Inversión Virtual');
  await page.getByLabel('Cuánto invertiste').fill('600000');
  await page.getByLabel('Intereses esperados').fill('30000');
  await page.getByLabel('La plata sale hoy').check();
  await button('Crear cuenta').click();
  await goTo('/');
  await isVisible('$638.000');
  await isVisible('$600.000 invertidos, aparte');
  const findInvestment = () => sheet('accounts').find(({ kind }) => kind === 'investment');
  await eventually(findInvestment);
  assert.deepEqual([findInvestment().expectedInterest, findInvestment().returnAccountId], [30000, 'Bancolombia']);

  await goTo(`/accounts/${findInvestment().id}/close`);
  await page.getByLabel('Dinero que entró').fill('628000');
  await isVisible('$28.000');
  await button('Guardar y archivar').click();
  await goTo('/');
  await isVisible('$1.266.000');
  await eventually(() => findInvestment().archived);
});

test('opens the spending of the month from the home screen', async () => {
  await page.getByRole('link', { name: 'Ver gastos' }).click();
  assert.ok(await page.getByRole('radio', { name: 'Gastos' }).isChecked());
  await isVisible('Tinto de la esquina');
  await isGone('De Bancolombia a Nequi');
  await goTo('/');
  await isVisible('$1.266.000');
});

test('a transfer becomes a loan and is repaid in cash', async () => {
  script.emails.loan = aBancolombiaEmail('ANA, transferiste $80,000.00 a la llave @999 desde tu cuenta *0000 a LAURA PEREZ WHEN');
  await button('Actualizado').click();
  await eventually(() => sheet('transactions').some(({ counterparty }) => counterparty === 'LAURA PEREZ'));
  await goTo('/transactions');
  await page.getByText('LAURA PEREZ').click();
  await page.getByRole('radio', { name: 'Préstamo' }).check();
  await page.getByLabel('A quién').fill('Laura');
  await button('Guardar').click();
  await isVisible('Préstamo, Bancolombia');
  await goTo('/loans');
  await page.getByRole('link', { name: /Laura/ }).click();
  await page.getByRole('link', { name: 'Anotar un pago' }).click();
  await page.getByLabel('Cuánto te pagó').fill('30000');
  await button('Guardar pago').click();
  await isVisible('$50.000');
  await eventually(() => sheet('transactions').some(({ type, loanId }) => type === 'loanRepayment' && loanId === sheet('loans')[0].id));
  await button('Ya no me debe').click();
  await isVisible('y lo diste por cerrado');
  await eventually(() => sheet('loans')[0].closed);
});

test('a charge is followed as a subscription', async () => {
  await goTo('/transactions');
  await page.getByText('Tinto de la esquina').click();
  await page.getByRole('link', { name: 'Es una suscripción' }).click();
  await page.getByLabel('Nombre').fill('Café del mes');
  await button('Guardar').click();
  await goTo('/subscriptions');
  await isVisible('Este mes ya se cobraron todas');
  await isVisible('Café del mes');
  await eventually(() => sheet('subscriptions')[0]?.key === 'CAFE');
});

test('what the app does not understand waits for an answer', async () => {
  script.notify('Nequi', 'Movimos $5.000 de tu bolsillo');
  await goTo('/');
  await button('Actualizado').click();
  await page.getByRole('link', { name: /Más/ }).click();
  await isVisible('1 aviso sin registrar');
  await page.getByRole('link', { name: /Por revisar/ }).click();
  await button('Listo').click();
  await isVisible('No hay nada pendiente');
  await eventually(() => sheet('reviewItems').length === 0);
  await goTo('/');
});

test('buys euros and sees what they are worth', async () => {
  const day = (daysAgo) => new Date(Date.now() - daysAgo * 864e5 - 5 * 36e5).toISOString().slice(0, 10);
  script.repository.append('rates', [
    { date: day(2), currency: 'EUR', pesos: 4380 },
    { date: day(1), currency: 'EUR', pesos: 4400 },
    { date: day(1), currency: 'USD', pesos: 3700 },
  ]);
  await goTo('/accounts/new');
  await page.getByLabel('Nombre').fill('Global66 euros');
  await page.getByRole('combobox', { name: 'Moneda' }).selectOption('EUR');
  await page.getByLabel('Saldo de hoy').pressSequentially('1000,5');
  assert.equal(await page.getByLabel('Saldo de hoy').inputValue(), '1.000,5');
  await button('Crear cuenta').click();
  const findEuros = () => sheet('accounts').find(({ currency }) => currency === 'EUR');
  await eventually(findEuros);
  await goTo('/');
  await isVisible('€1.000,50');
  await isVisible('$4.402.200');
  await isVisible('$1.216.000');

  await page.waitForTimeout(60500 - (Date.now() % 60000)); // The exchange has to happen after the balance.
  await goTo(`/accounts/${findEuros().id}`);
  await isVisible('Un euro vale $4.400');
  await page.getByRole('link', { name: 'Pasar plata a euros' }).click();
  await page.getByLabel('Cuánto salió').fill('450000');
  await page.getByRole('combobox', { name: 'Sale de' }).selectOption('Bancolombia');
  await page.getByLabel('Cuántos euros entraron').pressSequentially('100');
  await isVisible('Cada euro a $4.500. La tasa de referencia era $4.400.');
  await button('Guardar cambio').click();
  await isVisible('€1.100,50');
  await isVisible('cada euro te costó $4.500');
  await isVisible('+€100,00');
  await eventually(() => sheet('transactions').some(({ receivedAmount }) => receivedAmount === 100));
  await page.getByText('De Bancolombia a Global66 euros').click();
  await isVisible('Entraron €100,00 a Global66 euros');
  await button('Eliminar').click();
  await button('Sí, eliminar').click();
  await eventually(() => !sheet('transactions').some(({ receivedAmount }) => receivedAmount === 100));

  await goTo('/currencies');
  await isVisible('Subió $20 en la semana');
  await page.getByRole('button', { name: /\$4\.380/ }).click();
  await page.getByLabel('Euro').getByText('$4.380', { exact: true }).waitFor();
  await goTo('/');
});

test('hides every figure', async () => {
  await button('Ocultar cifras').click();
  await isGone('$1.216.000');
  assert.ok(!(await page.innerText('main')).includes('216'));
  await button('Mostrar cifras').click();
});

test('opens without internet', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await isVisible('$1.216.000');
  await context.setOffline(true);
  signal.isOn = false;
  await page.reload();
  await isVisible('$1.216.000');
  await context.setOffline(false);
  signal.isOn = true;
});

test('every screen fits the width of the phone, in both themes', async () => {
  for (const theme of ['Claro', 'Oscuro']) {
    await goTo('/settings');
    await page.getByRole('radio', { name: theme }).check();
    for (const path of [
      '/',
      '/transactions',
      '/calendar',
      '/accounts',
      '/accounts/Nequi',
      '/accounts/Nequi/edit',
      '/accounts/new',
      '/add',
      '/more',
      '/subscriptions',
      '/subscriptions/new',
      '/loans',
      '/loans/new',
      '/review',
      '/currencies',
      '/settings',
    ]) {
      await goTo(path);
      await page.getByRole('main').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} overflows`);
      if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${theme}${path.replaceAll('/', '_')}.png` });
    }
  }
});

test('disconnecting deletes the copy on the phone', async () => {
  await goTo('/settings');
  await button('Desconectar este teléfono').click();
  await button('Sí, desconectar').click();
  await button('Conectar mi hoja').waitFor();
  await page.reload();
  await button('Conectar mi hoja').waitFor();
});

test('there were no errors in the console', () => assert.deepEqual(errors, []));
