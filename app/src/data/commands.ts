import type { AccountKind, GoalPeriod, InterestPayout, Subscription, TransactionType } from '../domain/types';
import type { AccountKey } from './ledgerSchema';

/** What the app can save. The phone creates every id, so sending a command twice does not duplicate anything. */
export interface AddTransaction {
  action: 'addTransaction';
  id: string;
  date: string;
  accountId: string;
  type: TransactionType;
  amount: number;
  counterparty: string;
  category: string;
  note: string;
  /** The other own account, in transfers and card payments. */
  otherAccountId?: string;
  /** What enters the other account, when it has another currency. */
  receivedAmount?: number;
  /** The loan that a repayment belongs to. */
  loanId?: string;
}
export interface DeleteTransaction {
  action: 'deleteTransaction';
  id: string;
}
export interface ClassifyTransaction {
  action: 'classifyTransaction';
  id: string;
  type: TransactionType;
  category: string;
  note: string;
  alias: string;
  /** Applies the same answer to the counterparty from now on. */
  remember: boolean;
  otherAccountId?: string;
}
export interface SaveAccount {
  action: 'saveAccount';
  id: string;
  name: string;
  kind: AccountKind;
  currency: string;
  color: string;
  archived: boolean;
  cutoffDay: number | null;
  keys: Omit<AccountKey, 'accountId'>[];
  maturityDate?: string;
  expectedInterest?: number | null;
  interestPayout?: InterestPayout;
  returnAccountId?: string;
  purchaseGoal?: number | null;
  goalPeriod?: GoalPeriod | '';
}
export interface SaveBalance {
  action: 'saveBalance';
  id: string;
  accountId: string;
  date: string;
  amount: number;
}
export interface CloseInvestment {
  action: 'closeInvestment';
  id: string;
  accountId: string;
  date: string;
  capital: number;
  received: number;
}
export interface UpdateStatement {
  action: 'updateStatement';
  id: string;
  cutoffDate?: string;
  dueDate?: string;
  total?: number;
  paid?: boolean;
}
export interface SaveSetting {
  action: 'saveSetting';
  name: 'cashCountDays';
  value: number;
}

/** With `transactionId`, that money was the loan, and its amount and date win. */
export interface SaveLoan {
  action: 'saveLoan';
  id: string;
  person: string;
  amount: number;
  date: string;
  transactionId: string;
}
export interface CloseLoan {
  action: 'closeLoan';
  id: string;
  closed: boolean;
}
export interface MarkAsRepayment {
  action: 'markAsRepayment';
  id: string;
  loanId: string;
}
/** What was not received in cash stays as a loan with `loanId`. */
export interface MarkAsCashExchange {
  action: 'markAsCashExchange';
  id: string;
  received: number;
  loanId: string;
  person: string;
}
export interface SaveSubscription extends Subscription {
  action: 'saveSubscription';
}
export interface ResolveReviewItem {
  action: 'resolveReviewItem';
  id: string;
}

export type Command =
  | AddTransaction
  | DeleteTransaction
  | ClassifyTransaction
  | SaveAccount
  | SaveBalance
  | CloseInvestment
  | UpdateStatement
  | SaveSetting
  | SaveLoan
  | CloseLoan
  | MarkAsRepayment
  | MarkAsCashExchange
  | SaveSubscription
  | ResolveReviewItem;
export type CommandOf<Action extends Command['action']> = Extract<Command, { action: Action }>;

export const newId = (prefix: 'manual' | 'account' | 'balance' | 'loan' | 'subscription') => `${prefix}-${crypto.randomUUID()}`;
