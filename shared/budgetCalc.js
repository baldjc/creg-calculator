/**
 * Budget Calculator
 * Calculate budget allocation across needs, wants, and savings
 */

/**
 * Calculate budget breakdown
 * @param {number} netMonthlyIncome - Net monthly income after tax
 * @param {Array<{label: string, amount: number}>} needs - Needs bucket items
 * @param {Array<{label: string, amount: number}>} wants - Wants bucket items
 * @param {Array<{label: string, amount: number}>} savings - Savings bucket items
 * @returns {Object} - Complete budget breakdown
 */
function calculateBudget(netMonthlyIncome, needs, wants, savings) {
  const needsTotal = needs.reduce((sum, item) => sum + item.amount, 0);
  const wantsTotal = wants.reduce((sum, item) => sum + item.amount, 0);
  const savingsTotal = savings.reduce((sum, item) => sum + item.amount, 0);

  const totalLivingCosts = needsTotal + wantsTotal + savingsTotal;
  const remainingIncome = netMonthlyIncome - totalLivingCosts;

  const needsGoal = netMonthlyIncome * 0.50;
  const wantsGoal = netMonthlyIncome * 0.30;
  const savingsGoal = netMonthlyIncome * 0.20;

  return {
    needs: {
      items: needs,
      total: needsTotal,
      percentage: needsTotal / netMonthlyIncome,
      goal: needsGoal,
      difference: needsGoal - needsTotal
    },
    wants: {
      items: wants,
      total: wantsTotal,
      percentage: wantsTotal / netMonthlyIncome,
      goal: wantsGoal,
      difference: wantsGoal - wantsTotal
    },
    savings: {
      items: savings,
      total: savingsTotal,
      percentage: savingsTotal / netMonthlyIncome,
      goal: savingsGoal,
      difference: savingsGoal - savingsTotal
    },
    totalLivingCosts,
    remainingIncome
  };
}

module.exports = {
  calculateBudget
};
