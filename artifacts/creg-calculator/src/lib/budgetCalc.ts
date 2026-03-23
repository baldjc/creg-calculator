/**
 * Budget Calculator — 50/30/20 rule
 */

export interface BudgetItem {
  label: string;
  amount: number;
  editable?: boolean;
}

export interface BucketResult {
  items: BudgetItem[];
  total: number;
  percentage: number;
  goal: number;
  difference: number;
}

export interface BudgetResult {
  needs: BucketResult;
  wants: BucketResult;
  savings: BucketResult;
  totalLivingCosts: number;
  remainingIncome: number;
}

export function calculateBudget(
  netMonthlyIncome: number,
  needs: BudgetItem[],
  wants: BudgetItem[],
  savings: BudgetItem[]
): BudgetResult {
  const needsTotal = needs.reduce((sum, item) => sum + item.amount, 0);
  const wantsTotal = wants.reduce((sum, item) => sum + item.amount, 0);
  const savingsTotal = savings.reduce((sum, item) => sum + item.amount, 0);
  const totalLivingCosts = needsTotal + wantsTotal + savingsTotal;

  return {
    needs: {
      items: needs,
      total: needsTotal,
      percentage: netMonthlyIncome > 0 ? needsTotal / netMonthlyIncome : 0,
      goal: netMonthlyIncome * 0.50,
      difference: (netMonthlyIncome * 0.50) - needsTotal
    },
    wants: {
      items: wants,
      total: wantsTotal,
      percentage: netMonthlyIncome > 0 ? wantsTotal / netMonthlyIncome : 0,
      goal: netMonthlyIncome * 0.30,
      difference: (netMonthlyIncome * 0.30) - wantsTotal
    },
    savings: {
      items: savings,
      total: savingsTotal,
      percentage: netMonthlyIncome > 0 ? savingsTotal / netMonthlyIncome : 0,
      goal: netMonthlyIncome * 0.20,
      difference: (netMonthlyIncome * 0.20) - savingsTotal
    },
    totalLivingCosts,
    remainingIncome: netMonthlyIncome - totalLivingCosts
  };
}
