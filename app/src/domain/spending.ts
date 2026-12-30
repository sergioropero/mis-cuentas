import { balanceAdjustments } from './balances';
import { dayOf, monthOf } from './dates';
import { LOCAL_CURRENCY, sum } from './money';
import { toPesos } from './rates';
import { isExpense, isIncome } from './transactions';
import type { Ledger, Transaction } from './types';

/** Category names are user-facing content, so they stay in Spanish. */
export const UNCATEGORIZED = 'Sin categoría';
export const UNEXPLAINED_CASH = 'Efectivo sin detalle';

export interface Expense {
  date: string;
  category: string;
  amount: number;
  estimated: boolean;
}

export interface MonthSummary {
  spent: number;
  income: number;
  byCategory: Record<string, number>;
  estimated: boolean;
  unconverted: number;
}

function reportedExpenses(ledger: Ledger): Expense[] {
  return ledger.transactions.filter(isExpense).flatMap((transaction) => {
    const { date, category, currency } = transaction;
    const pesos = toPesos(ledger, transaction, date);
    return pesos === null ? [] : [{ date, category: category || UNCATEGORIZED, amount: pesos, estimated: currency !== LOCAL_CURRENCY }];
  });
}

/** Cash missing when counting was spent, even if nobody knows on what. */
function unexplainedCashExpenses(ledger: Ledger): Expense[] {
  return ledger.accounts
    .filter((account) => account.kind === 'cash' && account.currency === LOCAL_CURRENCY)
    .flatMap((account) => balanceAdjustments(account, ledger))
    .filter((adjustment) => adjustment.difference < 0)
    .map(({ balance, difference }) => ({ date: balance.date, category: UNEXPLAINED_CASH, amount: -difference, estimated: false }));
}

const expensesOf = (ledger: Ledger): Expense[] => [...reportedExpenses(ledger), ...unexplainedCashExpenses(ledger)];

function totalsBy(expenses: Expense[], keyOf: (expense: Expense) => string): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const expense of expenses) totals[keyOf(expense)] = (totals[keyOf(expense)] ?? 0) + expense.amount;
  return totals;
}

export const spentByDay = (ledger: Ledger) => totalsBy(expensesOf(ledger), (expense) => dayOf(expense.date));

export function summarizeMonth(ledger: Ledger, month: string): MonthSummary {
  const expenses = expensesOf(ledger).filter((expense) => monthOf(expense.date) === month);
  const inMonth = ledger.transactions.filter((transaction) => monthOf(transaction.date) === month);
  const inPesos = (transaction: Transaction) => toPesos(ledger, transaction, transaction.date);
  return {
    spent: sum(expenses.map((expense) => expense.amount)),
    income: sum(inMonth.filter(isIncome).map((transaction) => inPesos(transaction) ?? 0)),
    byCategory: totalsBy(expenses, (expense) => expense.category),
    estimated: expenses.some((expense) => expense.estimated),
    unconverted: inMonth.filter((transaction) => (isExpense(transaction) || isIncome(transaction)) && inPesos(transaction) === null).length,
  };
}

export interface CategoryShare {
  category: string;
  percentage: number;
}

/** The categories with most spending, and everything else under one name. Every part shows at least 1 %. */
export function largestCategories(byCategory: Record<string, number>, limit: number, restName: string): CategoryShare[] {
  const sorted = Object.entries(byCategory)
    .filter(([, amount]) => amount > 0)
    .sort(([, a], [, b]) => b - a);
  const total = sum(sorted.map(([, amount]) => amount));
  const rest = sum(sorted.slice(limit).map(([, amount]) => amount));
  const shown = rest > 0 ? [...sorted.slice(0, limit), [restName, rest] as const] : sorted;
  return shown.map(([category, amount]) => ({ category, percentage: Math.max(1, Math.round((amount / total) * 100)) }));
}
