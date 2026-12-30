import { counterpartyKey } from '../domain/names';
import { isIncomingType, isLoanRelated, isOutgoing } from '../domain/transactions';
import type { Account, Transaction, TransactionType } from '../domain/types';
import { closeLoan, markAsCashExchange, markAsRepayment, releaseLoan, saveLoan } from './applyLoanCommand';
import type { AddTransaction, ClassifyTransaction, Command, CommandOf } from './commands';
import type { AppLedger } from './ledgerSchema';
import { upsert } from './upsert';

/**
 * Shows a command on the phone while the script answers. It repeats the rules of the script, which has the last word;
 * tests/optimistic.test.ts compares both.
 */
type Handlers = { [Action in Command['action']]: (ledger: AppLedger, command: CommandOf<Action>) => AppLedger };

const CASH_ACCOUNT_ID = 'Efectivo';
const TYPES_WITHOUT_CATEGORY: TransactionType[] = ['ownTransfer', 'withdrawal', 'cardPayment'];

function otherOwnAccount(type: TransactionType, chosen: string): string {
  if (type === 'withdrawal' || type === 'cashExchange') return CASH_ACCOUNT_ID;
  return type === 'ownTransfer' || type === 'cardPayment' ? chosen : '';
}

function withAccounts(transaction: Transaction, outgoing: boolean, chosen: string): Transaction {
  const other = otherOwnAccount(transaction.type, chosen);
  return outgoing
    ? { ...transaction, fromAccountId: transaction.accountId, toAccountId: other }
    : { ...transaction, fromAccountId: other, toAccountId: transaction.accountId };
}

function addTransaction(ledger: AppLedger, command: AddTransaction): AppLedger {
  if (ledger.transactions.some((transaction) => transaction.id === command.id)) return ledger;
  const { id, date, accountId, type, amount, category, note, otherAccountId = '', loanId = '' } = command;
  const accountWith = (accountToFind: string) => ledger.accounts.find((account) => account.id === accountToFind);
  const other = accountWith(otherAccountId);
  const counterparty = command.counterparty || (other ? `A mi ${other.name}` : '');
  const transaction: Transaction = {
    id,
    date,
    accountId,
    type,
    amount,
    category,
    note,
    counterparty,
    currency: accountWith(accountId)?.currency ?? '',
    destination: type === 'cardPayment' ? otherAccountId : '',
    status: 'ok',
    loanId,
    receivedAmount: command.receivedAmount ?? null,
    key: counterpartyKey(counterparty),
    fromAccountId: '',
    toAccountId: '',
  };
  return { ...ledger, transactions: [...ledger.transactions, withAccounts(transaction, !isIncomingType(type), otherAccountId)] };
}

function currentOtherAccount(transaction: Transaction, outgoing: boolean): string {
  if (transaction.type !== 'ownTransfer') return '';
  return outgoing ? transaction.toAccountId : transaction.fromAccountId;
}

function reclassify(transaction: Transaction, command: ClassifyTransaction, outgoing: boolean, destination: string): Transaction {
  const { type } = command;
  const isTheOne = transaction.id === command.id;
  const updated = {
    ...transaction,
    type,
    category: TYPES_WITHOUT_CATEGORY.includes(type) ? '' : command.category,
    note: isTheOne ? command.note : transaction.note,
    loanId: isTheOne ? '' : transaction.loanId,
    destination: type === 'cardPayment' ? destination : transaction.destination,
  };
  const chosen =
    (isTheOne && command.otherAccountId) || currentOtherAccount(transaction, outgoing) || (type === 'cardPayment' ? destination : '');
  return withAccounts(updated, outgoing, chosen);
}

function classifyTransaction(ledger: AppLedger, command: ClassifyTransaction): AppLedger {
  const target = ledger.transactions.find((transaction) => transaction.id === command.id);
  if (!target) return ledger;
  const outgoing = isOutgoing(target);
  const isSimilar = (transaction: Transaction) =>
    transaction.key === target.key && isOutgoing(transaction) === outgoing && !isLoanRelated(transaction.type);
  const isAffected = (transaction: Transaction) => transaction.id === target.id || (command.remember && isSimilar(transaction));
  const destination = command.otherAccountId || target.destination;
  const transactions = ledger.transactions.map((transaction) =>
    isAffected(transaction) ? reclassify(transaction, command, outgoing, destination) : transaction,
  );
  const updated = { ...releaseLoan(ledger, target.id), transactions };
  if (!command.remember || !target.key) return updated;
  const { type, category, alias } = command;
  return {
    ...updated,
    rules: upsert(ledger.rules, { key: target.key, type, category, alias, dismissed: false }, (rule) => rule.key === target.key),
  };
}

function saveAccount(ledger: AppLedger, { action, keys, ...command }: CommandOf<'saveAccount'>): AppLedger {
  const existing = ledger.accounts.find((account) => account.id === command.id);
  const account: Account = {
    maturityDate: '',
    expectedInterest: null,
    interestPayout: '',
    returnAccountId: '',
    purchaseGoal: null,
    goalPeriod: '',
    ...command,
    order: existing?.order ?? ledger.accounts.length + 1,
    source: existing?.source ?? 'manual',
  };
  return {
    ...ledger,
    accounts: upsert(ledger.accounts, account, (candidate) => candidate.id === account.id),
    accountKeys: [
      ...ledger.accountKeys.filter((key) => key.accountId !== account.id),
      ...keys.map((key) => ({ ...key, accountId: account.id })),
    ],
  };
}

function closeInvestment(ledger: AppLedger, { id, accountId, date, capital, received }: CommandOf<'closeInvestment'>): AppLedger {
  const investment = ledger.accounts.find((account) => account.id === accountId);
  if (!investment) return ledger;
  const base = { action: 'addTransaction', date, note: '' } as const;
  const withCapital = addTransaction(ledger, {
    ...base,
    id,
    accountId,
    type: 'ownTransfer',
    amount: Math.min(capital, received),
    counterparty: '',
    category: '',
    otherAccountId: investment.returnAccountId,
  });
  const withEarnings =
    received <= capital
      ? withCapital
      : addTransaction(withCapital, {
          ...base,
          id: `${id}-returns`,
          accountId: investment.returnAccountId,
          type: 'income',
          amount: received - capital,
          counterparty: `Rendimientos ${investment.name}`,
          category: 'Rendimientos',
        });
  return {
    ...withEarnings,
    accounts: withEarnings.accounts.map((account) => (account.id === accountId ? { ...account, archived: true } : account)),
  };
}

const HANDLERS: Handlers = {
  addTransaction,
  classifyTransaction,
  saveAccount,
  closeInvestment,
  saveLoan,
  closeLoan,
  markAsRepayment,
  markAsCashExchange,
  deleteTransaction: (ledger, { id }) => ({
    ...releaseLoan(ledger, id),
    transactions: ledger.transactions.filter((transaction) => transaction.id !== id),
  }),
  saveSubscription: (ledger, { action, ...subscription }) => ({
    ...ledger,
    subscriptions: upsert(
      ledger.subscriptions,
      { ...subscription, key: counterpartyKey(subscription.key || subscription.name) },
      (candidate) => candidate.id === subscription.id,
    ),
  }),
  resolveReviewItem: (ledger, { id }) => ({ ...ledger, reviewItems: ledger.reviewItems.filter((item) => item.id !== id) }),
  saveBalance: (ledger, { action, ...balance }) => ({
    ...ledger,
    balances: upsert(ledger.balances, balance, (candidate) => candidate.id === balance.id),
  }),
  updateStatement: (ledger, { action, id, ...changes }) => ({
    ...ledger,
    statements: ledger.statements.map((statement) => (statement.id === id ? { ...statement, ...changes } : statement)),
  }),
  saveSetting: (ledger, { name, value }) => ({ ...ledger, settings: { ...ledger.settings, [name]: value } }),
};

export function applyCommand<Action extends Command['action']>(ledger: AppLedger, command: CommandOf<Action>): AppLedger {
  return HANDLERS[command.action as Action](ledger, command);
}
