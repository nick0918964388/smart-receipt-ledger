/**
 * Budget type definitions
 */

export interface Budget {
  id: number;
  monthlyBudget: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetProgress {
  monthlyBudget: number;
  currentSpent: number;
  percentage: number;
  isOverBudget: boolean;
  remainingBudget: number;
  daysRemaining: number;
  dailyBudgetRemaining: number;
}

export interface SCurveData {
  planned: number[];
  actual: number[];
  labels: string[];
}
