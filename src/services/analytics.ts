/**
 * Analytics Service
 * Handles budget analysis and S-Curve calculations
 */

import { Receipt } from '@/src/types/receipt';
import { BudgetProgress, SCurveData } from '@/src/types/budget';

class AnalyticsService {
  /**
   * Calculate S-Curve data for the month
   * BCWS = Budgeted Cost of Work Scheduled (planned spending curve)
   * ACWP = Actual Cost of Work Performed (actual spending curve)
   */
  calculateSCurveData(
    receipts: Receipt[],
    monthlyBudget: number,
    year: number,
    month: number
  ): SCurveData {
    const daysInMonth = new Date(year, month, 0).getDate();
    const labels: string[] = [];
    const planned: number[] = [];
    const actual: number[] = [];

    // Calculate daily budget allocation using S-Curve distribution
    // S-Curve assumes spending is lower at start/end of month, higher in middle
    const dailyBudgets = this.calculateSCurveDistribution(
      monthlyBudget,
      daysInMonth
    );

    // Calculate cumulative planned spending (BCWS)
    let cumulativePlanned = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      cumulativePlanned += dailyBudgets[day - 1];
      planned.push(Math.round(cumulativePlanned));
      labels.push(day.toString());
    }

    // Calculate cumulative actual spending (ACWP)
    const dailyActual = new Array(daysInMonth).fill(0);

    // Sum up receipts by day
    for (const receipt of receipts) {
      try {
        const receiptDate = new Date(receipt.date);
        if (
          receiptDate.getFullYear() === year &&
          receiptDate.getMonth() + 1 === month
        ) {
          const day = receiptDate.getDate();
          if (day >= 1 && day <= daysInMonth) {
            dailyActual[day - 1] += receipt.totalAmount;
          }
        }
      } catch {
        // Skip invalid dates
      }
    }

    // Calculate cumulative actual
    let cumulativeActual = 0;
    const today = new Date();
    const currentDay =
      today.getFullYear() === year && today.getMonth() + 1 === month
        ? today.getDate()
        : daysInMonth;

    for (let day = 1; day <= daysInMonth; day++) {
      cumulativeActual += dailyActual[day - 1];
      // Only include actual data up to current day
      if (day <= currentDay) {
        actual.push(Math.round(cumulativeActual));
      }
    }

    return {
      planned,
      actual,
      labels,
    };
  }

  /**
   * Calculate S-Curve distribution for budget
   * Uses a sigmoid-like distribution where spending is expected to be:
   * - Lower in first week (getting settled)
   * - Higher mid-month (regular expenses)
   * - Lower towards end (budget conscious)
   */
  private calculateSCurveDistribution(
    totalBudget: number,
    days: number
  ): number[] {
    const distribution: number[] = [];
    let totalWeight = 0;

    // Calculate weights using a bell-curve-like distribution
    for (let day = 1; day <= days; day++) {
      // Normalize day to 0-1 range
      const x = (day - 1) / (days - 1);
      // Bell curve centered at 0.5
      const weight = Math.exp(-Math.pow((x - 0.5) / 0.25, 2));
      distribution.push(weight);
      totalWeight += weight;
    }

    // Normalize to total budget
    return distribution.map((weight) => (weight / totalWeight) * totalBudget);
  }

  /**
   * Calculate budget progress and metrics
   */
  calculateBudgetProgress(
    receipts: Receipt[],
    monthlyBudget: number,
    year: number,
    month: number
  ): BudgetProgress {
    // Calculate total spent this month
    const currentSpent = receipts
      .filter((receipt) => {
        try {
          const date = new Date(receipt.date);
          return date.getFullYear() === year && date.getMonth() + 1 === month;
        } catch {
          return false;
        }
      })
      .reduce((sum, receipt) => sum + receipt.totalAmount, 0);

    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const currentDay =
      today.getFullYear() === year && today.getMonth() + 1 === month
        ? today.getDate()
        : daysInMonth;
    const daysRemaining = daysInMonth - currentDay;

    const percentage =
      monthlyBudget > 0 ? (currentSpent / monthlyBudget) * 100 : 0;
    const remainingBudget = monthlyBudget - currentSpent;
    const dailyBudgetRemaining =
      daysRemaining > 0 ? remainingBudget / daysRemaining : 0;

    return {
      monthlyBudget,
      currentSpent,
      percentage: Math.round(percentage * 10) / 10,
      isOverBudget: currentSpent > monthlyBudget,
      remainingBudget,
      daysRemaining,
      dailyBudgetRemaining: Math.round(dailyBudgetRemaining),
    };
  }

  /**
   * Check if spending rate is too fast
   */
  isSpendingTooFast(progress: BudgetProgress): boolean {
    if (progress.monthlyBudget === 0) return false;

    const today = new Date();
    const daysInMonth = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0
    ).getDate();
    const dayOfMonth = today.getDate();

    // Expected percentage based on day of month
    const expectedPercentage = (dayOfMonth / daysInMonth) * 100;

    // If actual spending is more than 20% ahead of expected, it's too fast
    return progress.percentage > expectedPercentage + 20;
  }

  /**
   * Get category breakdown for the month
   */
  getCategoryBreakdown(
    receipts: Receipt[],
    year: number,
    month: number
  ): Array<{ category: string; total: number; percentage: number }> {
    const categoryTotals: Record<string, number> = {};
    let grandTotal = 0;

    for (const receipt of receipts) {
      try {
        const date = new Date(receipt.date);
        if (date.getFullYear() === year && date.getMonth() + 1 === month) {
          const category = receipt.category || 'other';
          categoryTotals[category] =
            (categoryTotals[category] || 0) + receipt.totalAmount;
          grandTotal += receipt.totalAmount;
        }
      } catch {
        // Skip invalid dates
      }
    }

    return Object.entries(categoryTotals)
      .map(([category, total]) => ({
        category,
        total,
        percentage: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }

  /**
   * Calculate spending trend over multiple months
   */
  calculateTrend(
    receipts: Receipt[],
    months: number = 6
  ): Array<{ year: number; month: number; total: number }> {
    const now = new Date();
    const monthlyTotals: Record<string, number> = {};

    // Initialize months
    for (let i = 0; i < months; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
      monthlyTotals[key] = 0;
    }

    // Sum receipts
    for (const receipt of receipts) {
      try {
        const date = new Date(receipt.date);
        const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
        if (key in monthlyTotals) {
          monthlyTotals[key] += receipt.totalAmount;
        }
      } catch {
        // Skip invalid dates
      }
    }

    // Convert to array
    return Object.entries(monthlyTotals)
      .map(([key, total]) => {
        const [year, month] = key.split('-').map(Number);
        return { year, month, total };
      })
      .sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
      });
  }

  /**
   * Get insights based on spending data
   */
  getInsights(
    receipts: Receipt[],
    monthlyBudget: number,
    year: number,
    month: number
  ): string[] {
    const insights: string[] = [];
    const progress = this.calculateBudgetProgress(
      receipts,
      monthlyBudget,
      year,
      month
    );
    const categoryBreakdown = this.getCategoryBreakdown(receipts, year, month);

    // Budget warnings
    if (progress.isOverBudget) {
      insights.push(
        `已超出預算 $${(progress.currentSpent - progress.monthlyBudget).toLocaleString()}`
      );
    } else if (progress.percentage > 80) {
      insights.push(`已使用 ${progress.percentage}% 的預算，請注意支出`);
    }

    // Spending rate warning
    if (this.isSpendingTooFast(progress)) {
      insights.push('消費速度高於預期，建議減緩支出');
    }

    // Top category
    if (categoryBreakdown.length > 0) {
      const topCategory = categoryBreakdown[0];
      if (topCategory.percentage > 50) {
        insights.push(
          `${this.getCategoryName(topCategory.category)}類別佔支出 ${topCategory.percentage}%`
        );
      }
    }

    // Daily budget suggestion
    if (!progress.isOverBudget && progress.daysRemaining > 0) {
      insights.push(
        `剩餘預算建議每日 $${progress.dailyBudgetRemaining.toLocaleString()}`
      );
    }

    return insights;
  }

  private getCategoryName(category: string): string {
    const names: Record<string, string> = {
      food: '餐飲',
      groceries: '日用品',
      transport: '交通',
      entertainment: '娛樂',
      shopping: '購物',
      medical: '醫療',
      other: '其他',
    };
    return names[category] || category;
  }
}

export const analyticsService = new AnalyticsService();
