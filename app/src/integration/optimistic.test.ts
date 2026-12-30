import { describe, expect, it } from 'vitest';
import { installScript, moment } from '../../../script/tests/googleFakes.mjs';
import { applyCommand } from '../data/applyCommand';
import type { Command } from '../data/commands';
import { type AppLedger, ledgerSchema } from '../data/ledgerSchema';

/** What the phone shows at once has to be what the script saves. */
const script = installScript({ accountKeys: [{ value: '@300', kind: 'key', accountId: 'Nequi' }] });
const send = (payload: object) => ledgerSchema.parse(script.run(payload));

const manualId = (number: number) => `manual-0000000${number}`;
const investmentId = 'account-investment1';
const add = (
  number: number,
  minutesAgo: number,
  details: Pick<Extract<Command, { action: 'addTransaction' }>, 'type' | 'accountId' | 'amount'> & {
    counterparty?: string;
    category?: string;
    otherAccountId?: string;
  },
): Command => ({
  action: 'addTransaction',
  id: manualId(number),
  date: moment(-minutesAgo),
  counterparty: '',
  category: '',
  note: '',
  ...details,
});
const savings = { currency: 'COP', archived: false, cutoffDay: null };

const COMMANDS: Command[] = [
  { action: 'saveBalance', id: 'balance-00000001', accountId: 'Bancolombia', date: moment(-90), amount: 1000000 },
  add(1, 80, { type: 'purchase', accountId: 'Nequi', amount: 18000, counterparty: 'Café Ñandú', category: 'Restaurantes' }),
  add(2, 70, { type: 'ownTransfer', accountId: 'Bancolombia', otherAccountId: 'Nequi', amount: 50000 }),
  add(3, 60, { type: 'cardPayment', accountId: 'Bancolombia', otherAccountId: 'TC Davibank', amount: 90000 }),
  add(4, 50, { type: 'sent', accountId: 'Nequi', amount: 30000, counterparty: 'Marta R', category: 'Transferencias' }),
  add(5, 45, { type: 'sent', accountId: 'Nequi', amount: 31000, counterparty: 'MARTA R.', category: 'Transferencias' }),
  add(6, 44, { type: 'income', accountId: 'Nequi', amount: 5000, counterparty: 'Marta R', category: 'Otros ingresos' }),
  {
    action: 'classifyTransaction',
    id: manualId(4),
    type: 'purchase',
    category: 'Restaurantes',
    note: 'empanadas',
    alias: 'Empanadas Marta',
    remember: true,
  },
  {
    action: 'classifyTransaction',
    id: manualId(5),
    type: 'ownTransfer',
    category: '',
    note: '',
    alias: '',
    remember: false,
    otherAccountId: 'Efectivo',
  },
  {
    action: 'classifyTransaction',
    id: manualId(5),
    type: 'cardPayment',
    category: '',
    note: '',
    alias: '',
    remember: false,
    otherAccountId: 'TC Davibank',
  },
  {
    ...savings,
    action: 'saveAccount',
    id: investmentId,
    name: 'Inversión Virtual',
    kind: 'investment',
    color: 'turquoise',
    keys: [],
    maturityDate: '2027-06-30',
    expectedInterest: 30000,
    interestPayout: 'atMaturity',
    returnAccountId: 'Bancolombia',
  },
  add(7, 40, { type: 'ownTransfer', accountId: 'Bancolombia', otherAccountId: investmentId, amount: 600000 }),
  { action: 'closeInvestment', id: manualId(8), accountId: investmentId, date: moment(-10), capital: 600000, received: 628000 },
  {
    ...savings,
    action: 'saveAccount',
    id: 'Nequi',
    name: 'Mi Nequi',
    kind: 'bank',
    color: 'purple',
    keys: [{ value: '@301', kind: 'key' }],
  },
  {
    ...savings,
    action: 'saveAccount',
    id: 'TC Davibank',
    name: 'TC Davibank',
    kind: 'card',
    color: 'red',
    keys: [],
    purchaseGoal: 10,
    goalPeriod: 'calendarMonth',
  },
  { action: 'saveSetting', name: 'usdRate', value: 4100 },
  { action: 'deleteTransaction', id: manualId(6) },
];

const comparable = ({ transactions, accounts, balances, rules, accountKeys, settings }: AppLedger) => ({
  transactions: [...transactions].sort((a, b) => a.id.localeCompare(b.id)),
  accounts,
  balances,
  rules,
  accountKeys,
  settings,
});

describe('the optimistic change equals what the script saves', () => {
  let ledger = send({ action: 'read' });
  it.each(COMMANDS.map((command, index) => [`${index + 1}. ${command.action}`, command] as const))('%s', (_, command) => {
    const shown = applyCommand(ledger, command);
    const saved = send(command);
    expect(comparable(shown)).toEqual(comparable(saved));
    expect(comparable(applyCommand(shown, command)).transactions).toEqual(comparable(saved).transactions);
    ledger = saved;
  });
});
