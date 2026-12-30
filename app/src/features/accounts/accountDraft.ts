import { bogotaNow } from '../../data/clock';
import { type Command, newId, type SaveAccount } from '../../data/commands';
import type { AccountKey, AppLedger } from '../../data/ledgerSchema';
import { addMonths, dayInMonth, dayNumberOf, monthOf } from '../../domain/dates';
import { LOCAL_CURRENCY } from '../../domain/money';
import type { Account, AccountKind, GoalPeriod, InterestPayout } from '../../domain/types';

/** The answers in the account form. */
export interface AccountDraft {
  kind: AccountKind;
  name: string;
  color: string;
  currency: string;
  /** Balance, debt or invested capital of a new account. */
  openingAmount: number | null;
  /** Transfer keys, separated by commas. */
  keys: string;
  cutoffDay: string;
  purchaseGoal: string;
  goalPeriod: GoalPeriod;
  maturityDate: string;
  expectedInterest: number | null;
  interestPayout: InterestPayout;
  returnAccountId: string;
  /** The invested money leaves another account today. */
  movesMoneyToday: boolean;
}
export interface DraftContext {
  ledger: AppLedger;
  /** The account being edited. */
  account?: Account | undefined;
}

export const DEFAULT_COLOR = 'graphite';
export const INVESTMENT_COLOR = 'turquoise';
const DEFAULT_TERM_MONTHS = 6;
const MAX_PURCHASE_GOAL = 50;
const MINUTE_MS = 6e4;

const splitKeys = (keys: string) => keys.split(/[,\s]+/).filter(Boolean);
const isSameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const keysOf = ({ ledger, account }: DraftContext) => ledger.accountKeys.filter((key) => key.accountId === account?.id);

const cardDraft = (card?: Account): Pick<AccountDraft, 'cutoffDay' | 'purchaseGoal' | 'goalPeriod'> => ({
  cutoffDay: String(card?.cutoffDay ?? ''),
  purchaseGoal: String(card?.purchaseGoal ?? ''),
  goalPeriod: card?.goalPeriod || 'calendarMonth',
});

export function initialDraft(context: DraftContext, today: string): AccountDraft {
  const { account } = context;
  return {
    kind: account?.kind ?? 'bank',
    name: account?.name ?? '',
    color: account?.color ?? DEFAULT_COLOR,
    currency: account?.currency ?? LOCAL_CURRENCY,
    openingAmount: null,
    keys: [...new Set(keysOf(context).map((key) => key.value))].join(', '),
    ...cardDraft(account),
    maturityDate: account?.maturityDate || dayInMonth(addMonths(monthOf(today), DEFAULT_TERM_MONTHS), dayNumberOf(today)),
    expectedInterest: account?.expectedInterest ? Math.round(account.expectedInterest) : null,
    interestPayout: account?.interestPayout === 'monthly' ? 'monthly' : 'atMaturity',
    returnAccountId: account?.returnAccountId ?? '',
    movesMoneyToday: false,
  };
}

/** Accounts that can receive the money when an investment ends. */
export const returnAccounts = ({ ledger, account }: DraftContext, currency: string) =>
  ledger.accounts.filter(
    (candidate) =>
      candidate.kind === 'bank' && candidate.currency === currency && (!candidate.archived || candidate.id === account?.returnAccountId),
  );

export function returnAccountFor(draft: AccountDraft, context: DraftContext): Account | undefined {
  const candidates = returnAccounts(context, draft.currency);
  return candidates.find((candidate) => candidate.id === draft.returnAccountId) ?? candidates[0];
}

function isDayOfMonth(value: string): boolean {
  const day = Number(value);
  return Number.isInteger(day) && day >= 1 && day <= 31;
}

function goalError({ purchaseGoal, goalPeriod, cutoffDay }: AccountDraft): string | null {
  const goal = Number(purchaseGoal);
  if (goal < 1 || goal > MAX_PURCHASE_GOAL) return `La meta va de 1 a ${MAX_PURCHASE_GOAL} compras`;
  return goalPeriod === 'billingCycle' && !cutoffDay ? 'Escribe el día de corte para contar de corte a corte' : null;
}

/** The first problem to show, or null. */
export function draftError(draft: AccountDraft, context: DraftContext): string | null {
  const { ledger, account } = context;
  if (ledger.accounts.some((other) => other.id !== account?.id && isSameText(other.name, draft.name)))
    return 'Ya tienes una cuenta con ese nombre';
  const repeatedKey = splitKeys(draft.keys).find((value) =>
    ledger.accountKeys.some((key) => key.accountId !== account?.id && isSameText(key.value, value)),
  );
  if (draft.kind === 'bank' && repeatedKey) return `La llave ${repeatedKey} ya está en otra cuenta`;
  if (draft.kind === 'card' && draft.cutoffDay && !isDayOfMonth(draft.cutoffDay)) return 'El día de corte va de 1 a 31';
  if (draft.kind === 'card' && draft.purchaseGoal) return goalError(draft);
  if (draft.kind === 'investment' && !returnAccountFor(draft, context)) return 'Primero crea la cuenta a la que vuelve el dinero';
  return null;
}

export function isDraftComplete(draft: AccountDraft, { account }: DraftContext): boolean {
  if (!draft.name.trim()) return false;
  return draft.kind !== 'investment' || (draft.maturityDate !== '' && (account !== undefined || !!draft.openingAmount));
}

/** The same text can be stored as a key and as an account number: both are kept. */
function keysToSave(draft: AccountDraft, context: DraftContext): Omit<AccountKey, 'accountId'>[] {
  if (draft.kind !== 'bank') return [];
  const stored = keysOf(context);
  const written = splitKeys(draft.keys);
  const kept = stored.filter((key) => written.some((value) => isSameText(value, key.value))).map(({ value, kind }) => ({ value, kind }));
  const added = written
    .filter((value) => !stored.some((key) => isSameText(key.value, value)))
    .map((value) => ({ value, kind: 'key' as const }));
  return [...kept, ...added];
}

function goalFields({ kind, purchaseGoal, goalPeriod }: AccountDraft): Pick<SaveAccount, 'purchaseGoal' | 'goalPeriod'> {
  return kind === 'card' && purchaseGoal ? { purchaseGoal: Number(purchaseGoal), goalPeriod } : { purchaseGoal: null, goalPeriod: '' };
}

function investmentFields(draft: AccountDraft, context: DraftContext): Partial<SaveAccount> {
  if (draft.kind !== 'investment') return {};
  const { maturityDate, expectedInterest, interestPayout } = draft;
  return { maturityDate, expectedInterest, interestPayout, returnAccountId: returnAccountFor(draft, context)?.id ?? '' };
}

export function saveAccountCommand(draft: AccountDraft, context: DraftContext, archived = context.account?.archived ?? false): SaveAccount {
  const { kind, currency, color, cutoffDay } = draft;
  return {
    action: 'saveAccount',
    id: context.account?.id ?? newId('account'),
    name: draft.name.trim(),
    kind,
    currency,
    color,
    archived,
    cutoffDay: kind === 'card' && cutoffDay ? Number(cutoffDay) : null,
    keys: keysToSave(draft, context),
    ...goalFields(draft),
    ...investmentFields(draft, context),
  };
}

function openingBalanceCommands(accountId: string, draft: AccountDraft, context: DraftContext): Command[] {
  const amount = draft.openingAmount;
  if (amount === null) return [];
  const source = returnAccountFor(draft, context);
  const balance = { action: 'saveBalance', id: newId('balance'), accountId, date: bogotaNow(), amount } as const;
  if (draft.kind !== 'investment' || !draft.movesMoneyToday || !source) return [balance];
  // The investment starts at zero a minute before, and receives the transfer.
  return [
    { ...balance, amount: 0, date: bogotaNow(new Date(Date.now() - MINUTE_MS)) },
    {
      action: 'addTransaction',
      id: newId('manual'),
      type: 'ownTransfer',
      accountId: source.id,
      otherAccountId: accountId,
      amount,
      date: balance.date,
      counterparty: '',
      category: '',
      note: '',
    },
  ];
}

export function createAccountCommands(draft: AccountDraft, context: DraftContext): Command[] {
  const account = saveAccountCommand(draft, context);
  return [account, ...openingBalanceCommands(account.id, draft, context)];
}
