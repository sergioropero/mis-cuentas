import { summarizeMonth } from './spending';
import type { Budget, Ledger } from './types';

const WARNING_RATIO = 0.8;

export interface BudgetStatus {
  category: string;
  limit: number;
  spent: number;
  remaining: number;
  percentage: number;
  status: 'onTrack' | 'nearLimit' | 'exceeded';
}

/** The limit in force is the latest one set up to that month. */
function budgetsInForce(budgets: Budget[], month: string): Budget[] {
  const latest = new Map<string, Budget>();
  for (const budget of budgets) {
    const current = latest.get(budget.category);
    if (budget.startMonth <= month && budget.startMonth >= (current?.startMonth ?? '')) latest.set(budget.category, budget);
  }
  // A limit of 0 removes the budget from that month on.
  return [...latest.values()].filter((budget) => budget.limit > 0);
}

function statusFor(ratio: number): BudgetStatus['status'] {
  if (ratio >= 1) return 'exceeded';
  return ratio >= WARNING_RATIO ? 'nearLimit' : 'onTrack';
}

export function budgetStatuses(ledger: Ledger, month: string): BudgetStatus[] {
  const { byCategory } = summarizeMonth(ledger, month);
  return budgetsInForce(ledger.budgets, month)
    .map(({ category, limit }) => {
      const spent = byCategory[category] ?? 0;
      const ratio = spent / limit;
      // Rounded down so 100 % is never announced early.
      return { category, limit, spent, remaining: limit - spent, percentage: Math.floor(ratio * 100 + 1e-9), status: statusFor(ratio) };
    })
    .sort((a, b) => b.percentage - a.percentage);
}
