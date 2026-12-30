import { z } from 'zod';
import { ACCOUNT_KINDS, type Ledger, TRANSACTION_TYPES } from '../domain/types';

/** The sheet can be edited by hand: odd values are fixed or left out, but they never break the app. */
const text = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => String(value ?? ''));
const requiredText = text.refine(Boolean);
const date = text.refine((value) => /^\d{4}-\d{2}-\d{2}/.test(value));
const number = z.number().catch(0);
const optionalNumber = z.number().nullable().catch(null);
const flag = z.boolean().catch(false);

/** Keeps the valid rows and leaves out the others. */
const rowsOf = <Row extends z.ZodType>(row: Row) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((rows) =>
      rows.flatMap((candidate) => {
        const result = row.safeParse(candidate);
        return result.success ? [result.data] : [];
      }),
    );

const transaction = z.object({
  id: requiredText,
  date,
  accountId: text,
  type: z.enum(TRANSACTION_TYPES),
  amount: z.number(),
  currency: text,
  counterparty: text,
  destination: text,
  category: text,
  status: z.enum(['ok', 'rejected']).catch('ok'),
  note: text,
  fromAccountId: text,
  toAccountId: text,
  loanId: text,
  receivedAmount: optionalNumber,
  key: text,
});
const account = z.object({
  id: requiredText,
  name: text,
  kind: z.enum(ACCOUNT_KINDS),
  currency: text,
  color: text,
  order: number,
  archived: flag,
  source: text,
  cutoffDay: optionalNumber,
  maturityDate: text,
  expectedInterest: optionalNumber,
  interestPayout: z.enum(['', 'atMaturity', 'monthly']).catch(''),
  returnAccountId: text,
  purchaseGoal: optionalNumber,
  goalPeriod: z.enum(['', 'calendarMonth', 'billingCycle']).catch(''),
});
const accountKey = z.object({ value: requiredText, kind: z.enum(['key', 'accountNumber']).catch('key'), accountId: text });
const balance = z.object({ id: requiredText, accountId: text, date, amount: z.number() });
const statement = z.object({
  id: requiredText,
  receivedOn: text,
  accountId: text,
  cutoffDate: text,
  dueDate: text,
  total: optionalNumber,
  paid: flag,
});
const loan = z.object({
  id: requiredText,
  person: text,
  amount: z.number(),
  date,
  reason: z.enum(['loan', 'cashExchange']).catch('loan'),
  transactionId: text,
  closed: flag,
});
const subscription = z.object({
  id: requiredText,
  key: text,
  name: text,
  amount: z.number(),
  currency: text,
  day: number,
  accountId: text,
  status: z.enum(['active', 'cancelled', 'dismissed']),
});
const rule = z.object({
  key: requiredText,
  type: z.enum(['', ...TRANSACTION_TYPES]).catch(''),
  category: text,
  alias: text,
  dismissed: flag,
});
const DEFAULT_SETTINGS = { cashCountDays: 15 };

export const ledgerSchema = z.object({
  version: z.literal(2),
  updatedAt: text,
  transactions: rowsOf(transaction),
  accounts: rowsOf(account),
  accountKeys: rowsOf(accountKey),
  balances: rowsOf(balance),
  statements: rowsOf(statement),
  loans: rowsOf(loan),
  subscriptions: rowsOf(subscription),
  rules: rowsOf(rule),
  categories: rowsOf(z.object({ name: requiredText, icon: text, order: number })),
  budgets: rowsOf(z.object({ category: requiredText, startMonth: text, limit: number })),
  rates: rowsOf(z.object({ date, currency: requiredText, pesos: z.number().positive() })),
  reviewItems: rowsOf(z.object({ id: requiredText, date: text, sender: text, subject: text, reason: text })),
  settings: z.object({ cashCountDays: z.number().catch(DEFAULT_SETTINGS.cashCountDays) }).catch(DEFAULT_SETTINGS),
});

type ParsedLedger = z.output<typeof ledgerSchema>;
/** Everything the phone keeps: what the calculations need, plus what only the screens use. */
export interface AppLedger extends ParsedLedger, Ledger {}
export type AccountKey = AppLedger['accountKeys'][number];
