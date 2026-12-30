/** The web app that the phone uses. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aBancolombiaEmail, installScript, moment } from './googleFakes.mjs';

const ACCOUNT_KEYS = [{ value: '@300', kind: 'key', accountId: 'Nequi' }];
function install() {
  const app = installScript({ accountKeys: ACCOUNT_KEYS });
  const fails = (payload, reason) => assert.throws(() => app.run(payload), reason);
  const add = (id, overrides) =>
    app.run({
      action: 'addTransaction',
      id: `manual-${id}`,
      date: moment(),
      accountId: 'Nequi',
      type: 'purchase',
      amount: 50000,
      counterparty: 'Tienda',
      ...overrides,
    });
  return { ...app, fails, add };
}

test('each token only does its own work', () => {
  const { post, properties, notify } = install();
  assert.equal(post({ action: 'read' }).code, 'access');
  assert.equal(post({ action: 'read', token: 'x' }).code, 'access');
  assert.equal(post({ action: 'read', token: properties.TOKEN_NOTIF }).ok, false);
  assert.equal(post({ accion: 'notificacion', token: properties.TOKEN, cuenta: 'Nequi', texto: 'x' }).ok, false);
  assert.equal(notify('Nequi', 'Pagaste $9.000 en TIENDA'), 'saved');
});

test('rejects unknown actions, even names that every object has', () => {
  const { fails } = install();
  for (const action of ['constructor', 'toString', '__proto__', 'deleteEverything']) fails({ action }, /desconocida/);
});

test('a busy script asks to retry, but reading still works', () => {
  const { request, lock } = install();
  lock.isBusy = true;
  assert.equal(request({ action: 'saveSetting', name: 'cashCountDays', value: 1 }).code, 'busy');
  const response = request({ action: 'sync' });
  assert.deepEqual([response.ok, response.sync], [true, null]);
});

test('adds a transaction once and deletes only manual ones', () => {
  const { add, run, fails, notify } = install();
  add('00000001');
  assert.equal(add('00000001').transactions.length, 1);
  assert.throws(() => add('00000002', { amount: -1 }), /monto/);
  assert.throws(() => add('00000002', { date: 'ayer' }), /fecha/);
  notify('Nequi', 'Pagaste $9.000 en TIENDA');
  const reported = run({ action: 'read' }).transactions.find((transaction) => transaction.id.startsWith('notif-'));
  fails({ action: 'deleteTransaction', id: reported.id }, /a mano/);
  assert.equal(run({ action: 'deleteTransaction', id: 'manual-00000001' }).transactions.length, 1);
});

test('a rule to pay someone does not change what that person sends', () => {
  const { run, fails, notify, transactions } = install();
  notify('Nequi', 'Enviaste $32.000 a Marta Rojas');
  run({
    action: 'classifyTransaction',
    id: transactions()[0].id,
    type: 'purchase',
    category: 'Restaurantes',
    alias: 'Empanadas Marta',
    remember: true,
  });
  notify('Nequi', 'Enviaste $28.000 a Marta Rojas');
  notify('Nequi', 'Recibiste $9.000 de Marta Rojas');
  assert.deepEqual(
    transactions().map(({ type, category }) => [type, category]),
    [
      ['purchase', 'Restaurantes'],
      ['purchase', 'Restaurantes'],
      ['income', 'Otros ingresos'],
    ],
  );
  fails({ action: 'classifyTransaction', id: transactions()[2].id, type: 'purchase', category: 'X' }, /no corresponde/);
  assert.equal(run({ action: 'forgetRule', key: 'MARTA ROJAS' }).rules.length, 0);
});

test('remembering a counterparty also changes its previous transactions', () => {
  const { add, run } = install();
  add('00000001', { type: 'sent', counterparty: 'Marta R' });
  add('00000002', { type: 'sent', counterparty: 'MARTA R.' });
  const { transactions } = run({
    action: 'classifyTransaction',
    id: 'manual-00000002',
    type: 'purchase',
    category: 'Restaurantes',
    remember: true,
  });
  assert.deepEqual(
    transactions.map(({ category }) => category),
    ['Restaurantes', 'Restaurantes'],
  );
});

test('a loan, its repayment and their limits', () => {
  const { add, run, fails } = install();
  const loan = { action: 'saveLoan', id: 'loan-00000001', transactionId: 'manual-00000001', person: 'Laura' };
  add('00000001', { type: 'sent', amount: 200000, counterparty: 'Laura' });
  run(loan);
  const saved = run(loan);
  assert.equal(saved.loans.length, 1);
  assert.equal(saved.transactions[0].type, 'loan');

  add('00000002', { type: 'income', amount: 80000, counterparty: 'Laura' });
  fails({ action: 'markAsRepayment', id: 'manual-00000001', loanId: loan.id }, /entra/);
  assert.equal(run({ action: 'markAsRepayment', id: 'manual-00000002', loanId: loan.id }).transactions[1].loanId, loan.id);
  fails({ action: 'classifyTransaction', id: 'manual-00000001', type: 'sent', category: '' }, /devoluciones/);
  run({ action: 'classifyTransaction', id: 'manual-00000002', type: 'income', category: 'Otros ingresos' });
  assert.equal(run({ action: 'classifyTransaction', id: 'manual-00000001', type: 'sent', category: 'Transferencias' }).loans.length, 0);
});

test('a loan without a transaction, repaid in cash and closed', () => {
  const { add, run } = install();
  assert.equal(
    run({ action: 'saveLoan', id: 'loan-00000002', person: 'Camilo', amount: 50000, date: moment() }).loans[0].transactionId,
    '',
  );
  const { transactions } = add('00000003', {
    accountId: 'Efectivo',
    type: 'loanRepayment',
    amount: 20000,
    counterparty: 'Camilo',
    loanId: 'loan-00000002',
  });
  assert.equal(transactions[0].toAccountId, 'Efectivo');
  assert.equal(run({ action: 'closeLoan', id: 'loan-00000002', closed: true }).loans[0].closed, true);
});

test('a cash exchange, complete and incomplete', () => {
  const { run, fails, notify, transactions } = install();
  notify('Bancolombia', 'Enviaste $100.000 a Suegra Uno');
  const [{ id }] = transactions();
  const exchange = { action: 'markAsCashExchange', id };
  const incomplete = run({ ...exchange, received: 60000, loanId: 'loan-00000001', person: 'Suegra' });
  const [transaction] = incomplete.transactions;
  assert.deepEqual([transaction.type, transaction.fromAccountId, transaction.toAccountId], ['cashExchange', 'Bancolombia', 'Efectivo']);
  assert.deepEqual([incomplete.loans[0].amount, incomplete.loans[0].reason], [40000, 'cashExchange']);
  assert.equal(run({ ...exchange, received: 100000 }).loans.length, 0);
  fails({ ...exchange, received: 100001 }, /más/);
  fails({ ...exchange, received: 1 }, /Identificador/);
});

test('accounts and their keys', () => {
  const { run, fails, script, emails, transactions, repository } = install();
  const account = {
    action: 'saveAccount',
    id: 'account-00000001',
    name: 'Ahorro viaje',
    kind: 'bank',
    currency: 'COP',
    color: 'green',
    keys: [{ value: '@viaje', kind: 'key' }],
  };
  const saved = run(account);
  assert.deepEqual([saved.accounts.length, saved.accountKeys.length], [9, 2]);
  fails({ ...account, id: 'account-00000002', keys: [{ value: '@300' }] }, /otra cuenta/);
  fails({ ...account, id: 'account-00000003', keys: [{ value: 'a=b' }] }, /carácter/);
  fails({ ...account, currency: 'USD' }, /crea otra/);
  fails({ ...account, id: 'x' }, /Identificador/);
  assert.equal(repository.all('accounts').length, 9);

  emails.v = aBancolombiaEmail('ANA, transferiste $1500.00 a la llave @viaje desde tu cuenta *0000 a ANA RUIZ WHEN');
  script.syncRecentEmails();
  assert.deepEqual([transactions()[0].toAccountId, transactions()[0].counterparty], ['account-00000001', 'A mi Ahorro viaje']);
  assert.equal(run({ ...account, archived: true, keys: [] }).accountKeys.length, 1);
});

test('only cards have a goal of purchases', () => {
  const { run, fails } = install();
  const card = { action: 'saveAccount', id: 'TC Davibank', name: 'TC Davibank', kind: 'card', currency: 'COP', purchaseGoal: 10 };
  const goalOf = (saved, id) => {
    const { purchaseGoal, goalPeriod } = saved.accounts.find((account) => account.id === id);
    return [purchaseGoal, goalPeriod];
  };
  assert.deepEqual(goalOf(run(card), card.id), [10, 'calendarMonth']);
  assert.deepEqual(goalOf(run({ ...card, goalPeriod: 'billingCycle' }), card.id), [10, 'billingCycle']);
  assert.deepEqual(goalOf(run({ ...card, purchaseGoal: null, goalPeriod: 'billingCycle' }), card.id), [null, '']);
  assert.deepEqual(goalOf(run({ ...card, id: 'Nequi', name: 'Nequi', kind: 'bank' }), 'Nequi'), [null, '']);
  fails({ ...card, purchaseGoal: 0 }, /1 a 50/);
  fails({ ...card, goalPeriod: 'week' }, /cómo se cuentan/);
});

test('installing again names the columns of a newer version', () => {
  const { script, repository } = install();
  const headers = repository.ensureSheet('accounts').getRange(1, 1, 1, 15);
  headers.setValues([Array(15).fill('')]);
  script.install();
  assert.deepEqual(headers.getValues()[0].slice(-2), ['metaCompras', 'periodoMeta']);
});

test('balances can be zero but not empty', () => {
  const { run, fails } = install();
  const balance = { action: 'saveBalance', id: 'balance-00000001', accountId: 'Nequi', date: moment(), amount: 365400 };
  run(balance);
  assert.deepEqual(
    run({ ...balance, amount: 0 }).balances.map(({ amount }) => amount),
    [0],
  );
  fails({ ...balance, amount: '' }, /saldo/);
  fails({ ...balance, accountId: 'No existe' }, /cuenta/);
});

const EUROS = { action: 'saveAccount', id: 'account-euros001', name: 'Global66 euros', kind: 'bank', currency: 'EUR', color: 'blue' };

test('changes pesos to euros between own accounts', () => {
  const { add, run, fails } = install();
  run(EUROS);
  const exchange = { type: 'ownTransfer', accountId: 'Global66', otherAccountId: EUROS.id, amount: 2300000, counterparty: '' };
  assert.throws(() => add('00000001', exchange), /monto/);
  assert.throws(() => add('00000001', { ...exchange, type: 'cardPayment', receivedAmount: 500 }), /misma moneda/);
  const [saved] = add('00000001', { ...exchange, receivedAmount: 500.25 }).transactions;
  assert.deepEqual(
    [saved.amount, saved.currency, saved.receivedAmount, saved.fromAccountId, saved.toAccountId],
    [2300000, 'COP', 500.25, 'Global66', EUROS.id],
  );
  fails({ action: 'classifyTransaction', id: saved.id, type: 'purchase', category: 'Viajes' }, /cambio de moneda/);
  const [, transfer] = add('00000002', { ...exchange, otherAccountId: 'Nequi', receivedAmount: 500 }).transactions;
  assert.equal(transfer.receivedAmount, null);
  fails({ action: 'classifyTransaction', id: transfer.id, type: 'ownTransfer', otherAccountId: EUROS.id }, /misma moneda/);
});

test('keeps the last rate of each day and works without them', () => {
  const { run, quotes, repository } = install();
  const sync = () => run({ action: 'sync' }).rates.map(({ currency, pesos }) => [currency, pesos]);
  assert.deepEqual(sync(), []);
  Object.assign(quotes, { USD: 3700.5, EUR: 4350 });
  sync();
  assert.deepEqual(sync(), [
    ['USD', 3700.5],
    ['EUR', 4350],
  ]);
  quotes.EUR = 4360;
  sync();
  delete quotes.USD;
  assert.deepEqual(sync(), [
    ['USD', 3700.5],
    ['EUR', 4360],
  ]);
  repository.update('rates', { ...repository.all('rates')[0], date: '2026-01-01' });
  assert.equal(sync().length, 2);
  repository.spreadsheet.getSheetByName('Cotizaciones').getRange = () => assert.fail('No answer');
  assert.equal(run({ action: 'sync' }).rates.length, 2);
});

test('budgets follow a renamed category', () => {
  const { run, fails, notify } = install();
  notify('Nequi', 'Pagaste $9.000 en RESTAURANTE X');
  const budget = { action: 'saveBudget', category: 'Restaurantes', startMonth: '2026-12' };
  run({ ...budget, limit: 250000 });
  run({ ...budget, limit: 300000 });
  const { transactions, budgets } = run({ action: 'saveCategory', name: 'Comidas', previousName: 'Restaurantes' });
  assert.equal(transactions[0].category, 'Comidas');
  assert.deepEqual(budgets, [{ category: 'Comidas', startMonth: '2026-12', limit: 300000 }]);
  fails({ action: 'saveCategory', name: 'Mercado', previousName: 'Comidas' }, /Ya existe/);
  fails({ ...budget, startMonth: '2026-13', limit: 1 }, /mes/);
});

test('subscriptions, dismissed counterparties and settings', () => {
  const { run, fails } = install();
  const subscription = {
    action: 'saveSubscription',
    id: 'subscription-00000001',
    name: 'Música',
    amount: 23900,
    day: 5,
    accountId: 'TC Bancolombia',
  };
  assert.equal(run(subscription).subscriptions[0].key, 'MUSICA');
  fails({ ...subscription, day: 32 }, /1 a 31/);
  assert.equal(run({ action: 'dismissCounterparty', key: 'Laura' }).rules[0].dismissed, true);
  assert.equal(run({ action: 'saveSetting', name: 'cashCountDays', value: 20 }).settings.cashCountDays, 20);
  fails({ action: 'saveSetting', name: 'verifySender', value: 0 }, /Ajuste/);
});

test('review items can be resolved', () => {
  const { run, notify } = install();
  assert.equal(notify('Nequi', 'Movimos $5.000 de tu bolsillo'), 'review');
  const [item] = run({ action: 'read' }).reviewItems;
  assert.equal(run({ action: 'resolveReviewItem', id: item.id }).reviewItems.length, 0);
});

test('text typed in the app does not run as a formula', () => {
  const { add, sheets } = install();
  const { transactions } = add('00000001', { counterparty: '=IMPORTXML("x")', note: '+1' });
  const row = sheets.Movimientos.rows[1];
  assert.deepEqual([row[6][0], row[10]], ["'", "'+1"]);
  assert.deepEqual([transactions[0].counterparty, transactions[0].note], ['=IMPORTXML("x")', '+1']);
});
