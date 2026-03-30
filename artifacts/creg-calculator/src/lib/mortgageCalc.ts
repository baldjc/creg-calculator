/**
 * Canadian Mortgage Calculations
 * All calculations use Canadian semi-annual compounding (not US monthly compounding)
 */

export function calculateCMHC(purchasePrice: number, downPayment: number): number | { error: string } {
  const downPaymentPercent = downPayment / purchasePrice;
  const principal = purchasePrice - downPayment;

  if (downPaymentPercent >= 0.20) return 0;

  if (purchasePrice > 1500000 && downPaymentPercent < 0.20) {
    return { error: "Properties over $1,500,000 require at least 20% down payment and are not eligible for CMHC insurance." };
  }

  let rate: number;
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

export function calculateMinDownPayment(purchasePrice: number): number {
  if (purchasePrice >= 1500000) return purchasePrice * 0.20;
  if (purchasePrice <= 500000) return purchasePrice * 0.05;
  return 500000 * 0.05 + (purchasePrice - 500000) * 0.10;
}

export function calculateMonthlyPayment(principal: number, annualRate: number, amortizationYears: number): number {
  const semiAnnualRate = 1 + annualRate / 2;
  const monthlyRate = Math.pow(semiAnnualRate, 1 / 6) - 1;
  const months = amortizationYears * 12;
  return principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
}

export function calculateTotalMonthlyCost(
  monthlyPI: number,
  monthlyPropertyTax: number,
  condoFees: number,
  annualInsurance: number
): number {
  return monthlyPI + monthlyPropertyTax + condoFees + (annualInsurance / 12);
}

export function calculatePropertyTax(purchasePrice: number, millRate: number): { annual: number; monthly: number } {
  const annual = purchasePrice * (millRate / 1000);
  return { annual, monthly: annual / 12 };
}

export function calculateStressTestRate(contractRate: number): number {
  return Math.max(contractRate + 0.02, 0.0525);
}

export function calculateGDS(
  stressTestedPI: number,
  monthlyPropertyTax: number,
  condoFees: number,
  heatAllowance: number,
  grossMonthlyIncome: number,
  rentalIncome: number
): number {
  const numerator = stressTestedPI + monthlyPropertyTax + (condoFees * 0.5) + heatAllowance;
  const denominator = grossMonthlyIncome + (rentalIncome * 0.5);
  return numerator / denominator;
}

export function calculateTDS(
  gdsNumerator: number,
  otherDebtPayments: number,
  grossMonthlyIncome: number,
  rentalIncome: number
): number {
  const numerator = gdsNumerator + otherDebtPayments;
  const denominator = grossMonthlyIncome + (rentalIncome * 0.5);
  return numerator / denominator;
}

export interface AmortizationRow {
  year: number;
  balance: number;
  equity: number;
  interestPaid: number;
}

export function calculateAmortizationTable(
  principal: number,
  annualRate: number,
  amortizationYears: number,
  yearsToShow = 5
): AmortizationRow[] {
  const semiAnnualRate = 1 + annualRate / 2;
  const monthlyRate = Math.pow(semiAnnualRate, 1 / 6) - 1;
  const monthlyPayment = calculateMonthlyPayment(principal, annualRate, amortizationYears);

  const table: AmortizationRow[] = [];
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

export interface HomeSaleEquityResult {
  grossEquity: number;
  tier1Amount: number;
  tier2Amount: number;
  commissionTotal: number;
  totalSellingCosts: number;
  netProceeds: number;
}

export function calculateHomeSaleEquity(
  salePrice: number,
  mortgageBalance: number,
  commissionTier1Rate: number,
  commissionTier2Rate: number,
  legalFees: number,
  mortgagePenalty: number,
  otherCosts: number
): HomeSaleEquityResult {
  const grossEquity = salePrice - mortgageBalance;
  const tier1Amount = Math.min(salePrice, 100_000) * (commissionTier1Rate / 100);
  const tier2Amount = Math.max(salePrice - 100_000, 0) * (commissionTier2Rate / 100);
  const commissionTotal = tier1Amount + tier2Amount;
  const totalSellingCosts = commissionTotal + legalFees + mortgagePenalty + otherCosts;
  const netProceeds = grossEquity - totalSellingCosts;
  return { grossEquity, tier1Amount, tier2Amount, commissionTotal, totalSellingCosts, netProceeds };
}

export interface AffordabilityBenchmark {
  percentage: number;
  label: string;
  benchmarkAmount: number;
  amountToReach: number;
  currentPercentage: number;
}

export interface ClosingCostsResult {
  totalClosingCosts: number;
}

export function calculateClosingCosts(
  lawyerFees: number,
  homeInspection: number,
  propertyTaxAdjustment: number,
  movingCosts: number,
  otherCosts: number
): ClosingCostsResult {
  return { totalClosingCosts: lawyerFees + homeInspection + propertyTaxAdjustment + movingCosts + otherCosts };
}

export type BridgeFinancingResult =
  | { needed: false }
  | {
      needed: true;
      bridgeAmount: number;
      termDays: number;
      interestCost: number;
      dailyCarryingCost: number;
      overlapCarryingCost: number;
      totalBridgeCost: number;
    };

export function calculateBridgeFinancing(
  bridgeAmount: number,
  annualRate: number,
  purchaseDate: string,
  saleDate: string,
  adminFee: number,
  currentHomeMonthly: number,
  newHomeMonthly: number
): BridgeFinancingResult {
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

export interface TotalCashToCloseResult {
  downPayment: number;
  totalClosingCosts: number;
  totalBridgeCost: number;
  totalCashToClose: number;
}

export function calculateTotalCashToClose(
  downPayment: number,
  totalClosingCosts: number,
  totalBridgeCost: number
): TotalCashToCloseResult {
  return { downPayment, totalClosingCosts, totalBridgeCost, totalCashToClose: downPayment + totalClosingCosts + totalBridgeCost };
}

export interface WalkAwayResult {
  salePrice: number;
  mortgageBalance: number;
  totalSellingCosts: number;
  downPayment: number;
  totalClosingCosts: number;
  totalBridgeCost: number;
  totalObligations: number;
  walkAwayNumber: number;
}

export function calculateWalkAwayNumber(
  salePrice: number,
  mortgageBalance: number,
  totalSellingCosts: number,
  downPayment: number,
  totalClosingCosts: number,
  totalBridgeCost: number
): WalkAwayResult {
  const totalObligations = mortgageBalance + totalSellingCosts + downPayment + totalClosingCosts + totalBridgeCost;
  return { salePrice, mortgageBalance, totalSellingCosts, downPayment, totalClosingCosts, totalBridgeCost, totalObligations, walkAwayNumber: salePrice - totalObligations };
}

export function calculateAffordabilityBenchmarks(
  totalMonthlyCost: number,
  netMonthlyIncome: number
): AffordabilityBenchmark[] {
  const currentPercentage = totalMonthlyCost / netMonthlyIncome;
  const benchmarks = [0.45, 0.35, 0.25];
  const labels = ["Stretched", "Moderate", "Comfortable"];

  return benchmarks.map((percentage, i) => ({
    percentage,
    label: labels[i],
    benchmarkAmount: netMonthlyIncome * percentage,
    amountToReach: (netMonthlyIncome * percentage) - totalMonthlyCost,
    currentPercentage
  }));
}
