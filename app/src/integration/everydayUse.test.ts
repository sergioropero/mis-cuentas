import { describe, expect, it } from 'vitest';
import { aBancolombiaEmail, installScript, moment } from '../../../script/tests/googleFakes.mjs';
import { type AppLedger, ledgerSchema } from '../data/ledgerSchema';
import { accountBalance } from '../domain/balances';
import { cardStatus } from '../domain/cards';
import { monthOf } from '../domain/dates';
import { totalOwedToMe } from '../domain/loans';
import { sum } from '../domain/money';
import { overviewOf } from '../domain/overview';
import { summarizeMonth } from '../domain/spending';
import { suggestionsFor } from '../domain/suggestions';

/** The real script feeds the calculations of the app. */
const INITIAL_BALANCES = [
  ['Bancolombia', 1000000],
  ['Nequi', 200000],
  ['Efectivo', 50000],
] as const;

function setUp() {
  const script = installScript({ accountKeys: [{ value: '@300', kind: 'key', accountId: 'Nequi' }] });
  const send = (payload: object) => ledgerSchema.parse(script.run(payload));
  INITIAL_BALANCES.forEach(([accountId, amount], index) =>
    send({ action: 'saveBalance', id: `balance-0000000${index}`, accountId, amount, date: moment(-60) }),
  );
  const receive = (content: string, minutesAgo: number) => {
    script.emails[content] = aBancolombiaEmail(content, -minutesAgo);
  };
  return { send, receive, notify: script.notify, sync: () => send({ action: 'sync' }), read: () => send({ action: 'read' }) };
}
const accountIn = (ledger: AppLedger, id: string) => ledger.accounts.find((account) => account.id === id)!;
const balanceOf = (ledger: AppLedger, id: string) => accountBalance(accountIn(ledger, id), ledger)?.amount;

describe('from the bank notice to the balance in the app', () => {
  it('a week of use adds up to the last peso', () => {
    const { send, receive, notify, sync, read } = setUp();
    receive('ANA, transferiste $100,000.00 a la llave @300 desde tu cuenta *0000 a ANA RUIZ WHEN', 30);
    receive('ANA, transferiste $80,000.00 a la llave 311 desde tu cuenta *0000 a SUEGRA UNO WHEN', 25);
    receive('Retiraste $50.000,00 en CAJERO de tu T.Deb **0000 WHEN', 20);
    receive('Compraste COP20.000,00 en TIENDA con tu T.Cred *0000, WHEN', 15);
    sync();
    notify('Nequi', 'Pagaste $30.000 en RESTAURANTE');
    notify('Nequi', 'Enviaste $40.000 a Camilo Paz');

    let ledger = read();
    const idOf = (counterparty: string) => ledger.transactions.find((transaction) => transaction.counterparty === counterparty)!.id;
    send({ action: 'markAsCashExchange', id: idOf('SUEGRA UNO'), received: 60000, loanId: 'loan-00000001', person: 'Suegra' });
    ledger = send({ action: 'saveLoan', id: 'loan-00000002', transactionId: idOf('Camilo Paz'), person: 'Camilo' });

    expect(balanceOf(ledger, 'Bancolombia')).toBe(1000000 - 100000 - 80000 - 50000);
    expect(balanceOf(ledger, 'Nequi')).toBe(200000 + 100000 - 30000 - 40000);
    expect(balanceOf(ledger, 'Efectivo')).toBe(50000 + 60000 + 50000);
    expect(totalOwedToMe(ledger)).toBe(20000 + 40000);
    const months = [...new Set(ledger.transactions.map((transaction) => monthOf(transaction.date)))];
    expect(sum(months.map((month) => summarizeMonth(ledger, month).spent))).toBe(20000 + 30000);

    notify('Nequi', 'Recibiste $40.000 de Camilo Paz');
    const suggestion = suggestionsFor(read(), moment()).find((candidate) => candidate.type === 'loanRepayment');
    ledger = send({ action: 'markAsRepayment', id: suggestion!.transaction.id, loanId: suggestion!.loan.id });
    expect([totalOwedToMe(ledger), balanceOf(ledger, 'Nequi')]).toEqual([20000, 270000]);

    ledger = send({ action: 'saveBalance', id: 'balance-00000009', accountId: 'TC Bancolombia', amount: 300000, date: moment(-40) });
    expect(cardStatus(accountIn(ledger, 'TC Bancolombia'), ledger, moment()).debt).toBe(320000);
  });

  it('an investment comes back with its returns', () => {
    const { send } = setUp();
    const id = 'account-investment1';
    const investment = {
      action: 'saveAccount',
      id,
      name: 'Inversión Virtual',
      kind: 'investment',
      color: 'x',
      maturityDate: '2027-06-30',
      expectedInterest: 30000,
      returnAccountId: 'Bancolombia',
    };
    expect(() => send({ ...investment, maturityDate: '' })).toThrow(/vencimiento/);
    expect(() => send({ ...investment, returnAccountId: 'Efectivo' })).toThrow(/vuelve/);
    send(investment);
    send({ action: 'saveBalance', id: 'balance-00000010', accountId: id, amount: 0, date: moment(-55) });
    let ledger = send({
      action: 'addTransaction',
      id: 'manual-00000001',
      type: 'ownTransfer',
      accountId: 'Bancolombia',
      otherAccountId: id,
      amount: 600000,
      date: moment(-50),
    });
    expect(overviewOf(ledger, moment())).toMatchObject({ inAccounts: 650000, invested: 600000 });

    const closing = {
      action: 'closeInvestment',
      id: 'manual-00000002',
      accountId: id,
      capital: 600000,
      received: 628000,
      date: moment(-5),
    };
    send(closing);
    ledger = send(closing);
    expect(ledger.transactions).toHaveLength(3);
    expect(overviewOf(ledger, moment())).toMatchObject({ inAccounts: 1278000, invested: 0 });
    expect(balanceOf(ledger, id)).toBe(0);
    expect(summarizeMonth(ledger, monthOf(moment(-5)))).toMatchObject({ income: 28000, spent: 0 });
    expect(() => send({ ...closing, id: 'manual-00000003' })).toThrow(/cerrada/);
  });

  it('moving money between own accounts never changes the total', () => {
    const { send, read } = setUp();
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % limit;
    };
    let ledger = read();
    for (let index = 0; index < 60; index++) {
      const from = random(3);
      const to = (from + 1 + random(2)) % 3;
      ledger = send({
        action: 'addTransaction',
        id: `manual-${String(index).padStart(8, '0')}`,
        type: 'ownTransfer',
        accountId: INITIAL_BALANCES[from]![0],
        otherAccountId: INITIAL_BALANCES[to]![0],
        amount: 1 + random(90000),
        date: moment(-50 + random(50)),
      });
    }
    expect(ledger.transactions).toHaveLength(60);
    expect(overviewOf(ledger, moment()).inAccounts).toBe(1250000);
  });
});
