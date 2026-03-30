/**
 * Canadian Mortgage Calculations
 * All calculations use Canadian semi-annual compounding (not US monthly compounding)
 */

/**
 * Calculate CMHC mortgage insurance premium
 * @param {number} purchasePrice - Total purchase price
 * @param {number} downPayment - Down payment amount
 * @returns {number|{error: string}} - CMHC premium amount or error object
 */
function calculateCMHC(purchasePrice, downPayment) {
  const downPaymentPercent = downPayment / purchasePrice;
  const principal = purchasePrice - downPayment;

  if (downPaymentPercent >= 0.20) {
    return 0;
  }

  if (purchasePrice > 1500000 && downPaymentPercent < 0.20) {
    return { error: "Properties over $1,500,000 require at least 20% down payment and are not eligible for CMHC insurance." };
  }

  let rate;
  if (downPaymentPercent >= 0.05 && downPaymentPercent < 0.10) {
    rate = 0.04;
  } else if (downPaymentPercent >= 0.10 && downPaymentPercent < 0.15) {
    rate = 0.031;
  } else if (downPaymentPercent >= 0.15 && downPaymentPercent < 0.20) {
    rate = 0.028;
  } else {
    return { error: "Minimum down payment is 5% of purchase price." };
  }

  return principal * rate;
}

/**
 * Calculate minimum down payment required
 * @param {number} purchasePrice - Total purchase price
 * @returns {number} - Minimum down payment amount
 */
function calculateMinDownPayment(purchasePrice) {
  if (purchasePrice >= 1500000) {
    return purchasePrice * 0.20;
  } else if (purchasePrice <= 500000) {
    return purchasePrice * 0.05;
  } else {
    return 500000 * 0.05 + (purchasePrice - 500000) * 0.10;
  }
}

/**
 * Calculate monthly mortgage payment using Canadian semi-annual compounding
 * @param {number} principal - Loan principal
 * @param {number} annualRate - Annual interest rate as decimal (e.g. 0.04 for 4%)
 * @param {number} amortizationYears - Amortization period in years
 * @returns {number} - Monthly payment amount
 */
function calculateMonthlyPayment(principal, annualRate, amortizationYears) {
  const semiAnnualRate = 1 + annualRate / 2;
  const monthlyRate = Math.pow(semiAnnualRate, 1 / 6) - 1;
  const months = amortizationYears * 12;
  const payment = principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  return payment;
}

/**
 * Calculate total monthly housing cost
 * @param {number} monthlyPI - Monthly principal + interest payment
 * @param {number} monthlyPropertyTax - Monthly property tax
 * @param {number} condoFees - Monthly condo fees
 * @param {number} annualInsurance - Annual home insurance
 * @returns {number} - Total monthly cost
 */
function calculateTotalMonthlyCost(monthlyPI, monthlyPropertyTax, condoFees, annualInsurance) {
  return monthlyPI + monthlyPropertyTax + condoFees + (annualInsurance / 12);
}

/**
 * Calculate property tax
 * @param {number} purchasePrice - Property value/purchase price
 * @param {number} millRate - Municipal mill rate (per $1,000 of assessed value)
 * @returns {{annual: number, monthly: number}} - Annual and monthly tax amounts
 */
function calculatePropertyTax(purchasePrice, millRate) {
  const annual = purchasePrice * (millRate / 1000);
  return { annual, monthly: annual / 12 };
}

/**
 * Calculate mortgage stress test rate
 * @param {number} contractRate - Your contract interest rate as decimal
 * @returns {number} - Stress test rate as decimal
 */
function calculateStressTestRate(contractRate) {
  return Math.max(contractRate + 0.02, 0.0525);
}

/**
 * Calculate Gross Debt Service (GDS) ratio
 * @param {number} stressTestedPI - Monthly P+I at stress test rate
 * @param {number} monthlyPropertyTax - Monthly property tax
 * @param {number} condoFees - Monthly condo fees
 * @param {number} heatAllowance - Monthly heat allowance
 * @param {number} grossMonthlyIncome - Gross monthly income
 * @param {number} rentalIncome - Monthly rental income (if any)
 * @returns {number} - GDS ratio as decimal
 */
function calculateGDS(stressTestedPI, monthlyPropertyTax, condoFees, heatAllowance, grossMonthlyIncome, rentalIncome) {
  const numerator = stressTestedPI + monthlyPropertyTax + (condoFees * 0.5) + heatAllowance;
  const denominator = grossMonthlyIncome + (rentalIncome * 0.5);
  return numerator / denominator;
}

/**
 * Calculate Total Debt Service (TDS) ratio
 * @param {number} gdsNumerator - GDS numerator (housing costs)
 * @param {number} otherDebtPayments - Monthly other debt payments
 * @param {number} grossMonthlyIncome - Gross monthly income
 * @param {number} rentalIncome - Monthly rental income (if any)
 * @returns {number} - TDS ratio as decimal
 */
function calculateTDS(gdsNumerator, otherDebtPayments, grossMonthlyIncome, rentalIncome) {
  const numerator = gdsNumerator + otherDebtPayments;
  const denominator = grossMonthlyIncome + (rentalIncome * 0.5);
  return numerator / denominator;
}

/**
 * Calculate amortization table showing equity buildup
 * @param {number} principal - Initial loan principal
 * @param {number} annualRate - Annual interest rate as decimal
 * @param {number} amortizationYears - Total amortization in years
 * @param {number} yearsToShow - How many years to show (default 5)
 * @returns {Array<{year: number, balance: number, equity: number, interestPaid: number}>}
 */
function calculateAmortizationTable(principal, annualRate, amortizationYears, yearsToShow = 5) {
  const semiAnnualRate = 1 + annualRate / 2;
  const monthlyRate = Math.pow(semiAnnualRate, 1 / 6) - 1;
  const monthlyPayment = calculateMonthlyPayment(principal, annualRate, amortizationYears);

  const table = [];
  let balance = principal;
  let totalInterestPaid = 0;
  let totalEquity = 0;

  for (let year = 1; year <= yearsToShow; year++) {
    for (let month = 1; month <= 12; month++) {
      const interestPayment = balance * monthlyRate;
      const principalPayment = monthlyPayment - interestPayment;
      totalInterestPaid += interestPayment;
      totalEquity += principalPayment;
      balance -= principalPayment;
    }

    table.push({
      year,
      balance: Math.max(0, balance),
      equity: totalEquity,
      interestPaid: totalInterestPaid
    });
  }

  return table;
}

/**
 * Calculate affordability benchmarks
 * @param {number} totalMonthlyCost - Total monthly housing cost
 * @param {number} netMonthlyIncome - Net monthly income after tax
 * @returns {Array<{percentage: number, label: string, benchmarkAmount: number, amountToReach: number, currentPercentage: number}>}
 */
function calculateAffordabilityBenchmarks(totalMonthlyCost, netMonthlyIncome) {
  const currentPercentage = totalMonthlyCost / netMonthlyIncome;
  const benchmarks = [0.45, 0.35, 0.25];
  const labels = ["Stretched", "Moderate", "Comfortable"];

  return benchmarks.map((percentage, i) => {
    const benchmarkAmount = netMonthlyIncome * percentage;
    const amountToReach = benchmarkAmount - totalMonthlyCost;
    return {
      percentage,
      label: labels[i],
      benchmarkAmount,
      amountToReach,
      currentPercentage
    };
  });
}

/**
 * Calculate total buyer closing costs
 */
function calculateClosingCosts(lawyerFees, homeInspection, propertyTaxAdjustment, movingCosts, otherCosts) {
  return {
    totalClosingCosts: lawyerFees + homeInspection + propertyTaxAdjustment + movingCosts + otherCosts
  };
}

/**
 * Calculate bridge financing costs
 * Simple interest (NOT compounded), termDays = saleDate - purchaseDate
 */
function calculateBridgeFinancing(bridgeAmount, annualRate, purchaseDate, saleDate, adminFee, currentHomeMonthly, newHomeMonthly) {
  const purchase = new Date(purchaseDate);
  const sale = new Date(saleDate);
  const termDays = Math.round((sale.getTime() - purchase.getTime()) / (1000 * 60 * 60 * 24));
  if (termDays <= 0) return { needed: false };
  const interestCost = Math.round(bridgeAmount * (annualRate / 100 / 365) * termDays * 100) / 100;
  const dailyCarryingCost = (currentHomeMonthly + newHomeMonthly) / 30;
  const overlapCarryingCost = Math.round(dailyCarryingCost * termDays * 100) / 100;
  const totalBridgeCost = Math.round((interestCost + adminFee + overlapCarryingCost) * 100) / 100;
  return { needed: true, bridgeAmount, termDays, interestCost, dailyCarryingCost, overlapCarryingCost, totalBridgeCost };
}

/**
 * Calculate total cash required to close (down payment + closing costs + bridge costs)
 */
function calculateTotalCashToClose(downPayment, totalClosingCosts, totalBridgeCost) {
  return {
    downPayment,
    totalClosingCosts,
    totalBridgeCost,
    totalCashToClose: downPayment + totalClosingCosts + totalBridgeCost
  };
}

/**
 * Calculate walk-away number for simultaneous buy/sell
 */
function calculateWalkAwayNumber(salePrice, mortgageBalance, totalSellingCosts, downPayment, totalClosingCosts, totalBridgeCost) {
  const totalObligations = mortgageBalance + totalSellingCosts + downPayment + totalClosingCosts + totalBridgeCost;
  const walkAwayNumber = salePrice - totalObligations;
  return { salePrice, mortgageBalance, totalSellingCosts, downPayment, totalClosingCosts, totalBridgeCost, totalObligations, walkAwayNumber };
}

module.exports = {
  calculateCMHC,
  calculateMinDownPayment,
  calculateMonthlyPayment,
  calculateTotalMonthlyCost,
  calculatePropertyTax,
  calculateStressTestRate,
  calculateGDS,
  calculateTDS,
  calculateAmortizationTable,
  calculateAffordabilityBenchmarks,
  calculateClosingCosts,
  calculateBridgeFinancing,
  calculateTotalCashToClose,
  calculateWalkAwayNumber,
};
