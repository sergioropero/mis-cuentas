import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGoogle } from './googleFakes.mjs';

const { TransactionClassifier } = createGoogle().script.exported;
const aNotice = (overrides) => ({
  type: 'sent',
  accountId: 'Lulo',
  counterparty: 'Ana Maria Ruiz Gomez',
  destination: '',
  category: '',
  ...overrides,
});

test('recognizes the owner by name and by key', () => {
  const classifier = new TransactionClassifier({
    ownNames: ['Ana Ruiz'],
    accountKeys: [
      { value: '300', kind: 'key', accountId: 'Bancolombia' },
      { value: '@300', kind: 'key', accountId: 'Nequi' },
      { value: 'yo@correo.com', kind: 'key', accountId: 'Global66' },
      { value: '300', kind: 'accountNumber', accountId: 'Nequi' },
      { value: '555', kind: 'key', accountId: '' },
    ],
  });
  const classify = (overrides) => {
    const { type, counterparty } = classifier.classify(aNotice(overrides));
    return `${type} ${counterparty}`;
  };
  assert.equal(classify({}), 'ownTransfer Ana Maria Ruiz Gomez');
  assert.equal(classify({ counterparty: 'Pedro Ruiz' }), 'sent Pedro Ruiz');
  assert.equal(classify({ counterparty: 'YO', destination: '300' }), 'ownTransfer A mi Bancolombia');
  assert.equal(classify({ counterparty: 'YO', destination: '@300' }), 'ownTransfer A mi Nequi');
  assert.equal(classify({ counterparty: 'YO', destination: 'YO@correo.com' }), 'ownTransfer A mi Global66');
  assert.equal(classify({ counterparty: 'Cuenta 300', destination: '300' }), 'ownTransfer A mi Nequi');
  assert.equal(classify({ counterparty: 'Cuenta 555', destination: '555' }), 'ownTransfer Cuenta 555');
  assert.equal(classify({ counterparty: 'OTRO', destination: '@301' }), 'sent OTRO');
});

test('applies what the owner taught, and otherwise guesses the category', () => {
  const classifier = new TransactionClassifier({ rules: [{ key: 'QR 0011', type: 'purchase', category: 'Mercado' }] });
  const categoryOf = (overrides) => classifier.classify(aNotice(overrides)).category;
  assert.equal(categoryOf({ type: 'purchase', counterparty: 'QR 0011' }), 'Mercado');
  assert.equal(categoryOf({ type: 'purchase', counterparty: 'DLO*help.hbomax.com' }), 'Suscripciones');
  assert.equal(categoryOf({ type: 'purchase', counterparty: 'Tienda' }), 'Sin categoría');
  assert.equal(categoryOf({ type: 'income' }), 'Otros ingresos');
});
