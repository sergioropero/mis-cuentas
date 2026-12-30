import type { AccountKind, GoalPeriod, InterestPayout, TransactionType } from '../domain/types';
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
  name: 'usdRate' | 'cashCountDays';
  value: number;
}

export type Command =
  AddTransaction | DeleteTransaction | ClassifyTransaction | SaveAccount | SaveBalance | CloseInvestment | UpdateStatement | SaveSetting;
export type CommandOf<Action extends Command['action']> = Extract<Command, { action: Action }>;

export const newId = (prefix: 'manual' | 'account' | 'balance') => `${prefix}-${crypto.randomUUID()}`;
