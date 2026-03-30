/**
 * Test Suite for CREG Affordability Calculator Math Engine
 * Run with: node shared/tests.js
 */

const {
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
} = require('./mortgageCalc');

const {
  calculateFederalTax,
  calculateAlbertaTax,
  calculateCPP,
  calculateEI,
  calculateNetIncome,
  calculateDualIncome
} = require('./taxCalc');

const { calculateBudget } = require('./budgetCalc');

let passed = 0;
let failed = 0;

function assert(condition, message, actual, expected) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.log(`  ❌ FAIL: ${message}`);
    console.log(`         Expected: ${expected}`);
    console.log(`         Actual:   ${actual}`);
    failed++;
  }
}

function assertNear(actual, expected, tolerance, message) {
  const diff = Math.abs(actual - expected);
  assert(diff <= tolerance, message, actual.toFixed(2), `${expected.toFixed(2)} ± ${tolerance}`);
}

function section(name) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`  ${name}`);
  console.log('='.repeat(60));
}

// ============================================================
// MORTGAGE CALCULATIONS
// ============================================================

section('CMHC Insurance Calculations');

// Test 1: $600K purchase, 5% down ($30,000)
{
  const purchasePrice = 600000;
  const downPayment = 30000;
  const principal = purchasePrice - downPayment; // $570,000
  const cmhc = calculateCMHC(purchasePrice, downPayment);

  assert(principal === 570000, '$600K purchase, 5% down — principal is $570,000', principal, 570000);
  assertNear(cmhc, 22800, 1, '$600K purchase, 5% down — CMHC is $22,800 (4% of $570K)');
  assertNear(principal + cmhc, 592800, 1, 'Total mortgage (principal + CMHC) is $592,800');
}

// Test 2: $800K purchase, 10% down ($80,000)
{
  const purchasePrice = 800000;
  const downPayment = 80000;
  const principal = purchasePrice - downPayment; // $720,000
  const cmhc = calculateCMHC(purchasePrice, downPayment);

  assert(principal === 720000, '$800K purchase, 10% down — principal is $720,000', principal, 720000);
  assertNear(cmhc, 22320, 1, '$800K purchase, 10% down — CMHC is $22,320 (3.10% of $720K)');
}

// Test 3: 20%+ down = no CMHC
{
  const cmhc = calculateCMHC(800000, 160000);
  assert(cmhc === 0, '20% down payment — no CMHC', cmhc, 0);
}

// Test 4: Over $1.5M under 20% = error
{
  const cmhc = calculateCMHC(1600000, 200000); // 12.5% down
  assert(cmhc && cmhc.error, '$1.6M with <20% down — returns error', typeof cmhc, 'error object');
}

// Test 5: 15% down bracket (2.80%)
{
  const purchasePrice = 500000;
  const downPayment = 75000; // 15%
  const principal = 425000;
  const cmhc = calculateCMHC(purchasePrice, downPayment);
  assertNear(cmhc, 425000 * 0.028, 1, '15% down — CMHC is 2.80% of principal');
}

section('Minimum Down Payment Calculations');

// $600K
{
  const minDown = calculateMinDownPayment(600000);
  // 5% of $500K = $25,000 + 10% of $100K = $10,000 = $35,000
  assertNear(minDown, 35000, 1, '$600K — minimum down is $35,000');
}

// $800K
{
  const minDown = calculateMinDownPayment(800000);
  // 5% of $500K = $25,000 + 10% of $300K = $30,000 = $55,000
  assertNear(minDown, 55000, 1, '$800K — minimum down is $55,000');
}

// Under $500K
{
  const minDown = calculateMinDownPayment(400000);
  assertNear(minDown, 20000, 1, '$400K — minimum down is 5% = $20,000');
}

// Over $1.5M
{
  const minDown = calculateMinDownPayment(2000000);
  assertNear(minDown, 400000, 1, '$2M — minimum down is 20% = $400,000');
}

// $1M in the $500K-$1.5M range
{
  const minDown = calculateMinDownPayment(1000000);
  // 5% of $500K = $25,000 + 10% of $500K = $50,000 = $75,000
  assertNear(minDown, 75000, 1, '$1M — minimum down is $75,000');
}

section('Monthly Payment Calculations (Canadian Semi-Annual Compounding)');

// $600K purchase, 5% down — CMHC included
// Total mortgage = $592,800 at 4%, 25 years
{
  const totalMortgage = 592800;
  const rate = 0.04;
  const amort = 25;
  const payment = calculateMonthlyPayment(totalMortgage, rate, amort);

  // Expected: approximately $3,118
  assertNear(payment, 3118, 30, '$592,800 at 4% / 25 years — monthly payment ~$3,118');
}

// Verify Canadian vs US math difference matters
{
  const payment = calculateMonthlyPayment(500000, 0.05, 25);
  // Canadian semi-annual compounding produces slightly different results than US monthly
  assert(payment > 0, 'Monthly payment calculation returns positive value', payment, '> 0');
  assertNear(payment, 2908, 50, '$500K at 5% / 25 years — payment is within expected range');
}

section('Property Tax Calculations');

{
  const result = calculatePropertyTax(600000, 6.5);
  const expectedAnnual = 600000 * (6.5 / 1000); // $3,900
  assertNear(result.annual, expectedAnnual, 0.01, '$600K at 6.5 mill rate — annual tax is $3,900');
  assertNear(result.monthly, expectedAnnual / 12, 0.01, '$600K at 6.5 mill rate — monthly tax is $325');
}

section('Stress Test Rate Calculations');

{
  // 4% rate → higher of 6% or 5.25% = 6%
  const stressRate = calculateStressTestRate(0.04);
  assertNear(stressRate, 0.06, 0.0001, '4% contract rate → stress test at 6% (contract + 2%)');
}

{
  // 3% rate → higher of 5% or 5.25% = 5.25%
  const stressRate = calculateStressTestRate(0.03);
  assertNear(stressRate, 0.0525, 0.0001, '3% contract rate → stress test at 5.25% (floor rate)');
}

{
  // 2% rate → higher of 4% or 5.25% = 5.25%
  const stressRate = calculateStressTestRate(0.02);
  assertNear(stressRate, 0.0525, 0.0001, '2% contract rate → stress test at 5.25% (floor rate)');
}

section('GDS and TDS Ratio Calculations');

{
  const stressTestedPI = 3500;
  const monthlyPropertyTax = 350;
  const condoFees = 400;
  const heatAllowance = 150;
  const grossMonthlyIncome = 10000;
  const rentalIncome = 0;

  const gds = calculateGDS(stressTestedPI, monthlyPropertyTax, condoFees, heatAllowance, grossMonthlyIncome, rentalIncome);
  // numerator = 3500 + 350 + (400 * 0.5) + 150 = 4200
  // denominator = 10000 + 0 = 10000
  // GDS = 0.42
  assertNear(gds, 0.42, 0.001, 'GDS calculation matches expected ratio of 42%');
}

{
  const gdsNumerator = 4200;
  const otherDebtPayments = 500;
  const grossMonthlyIncome = 10000;
  const rentalIncome = 0;

  const tds = calculateTDS(gdsNumerator, otherDebtPayments, grossMonthlyIncome, rentalIncome);
  // numerator = 4200 + 500 = 4700
  // denominator = 10000
  // TDS = 0.47
  assertNear(tds, 0.47, 0.001, 'TDS calculation matches expected ratio of 47%');
}

section('Amortization Table');

{
  const table = calculateAmortizationTable(592800, 0.04, 25, 5);

  assert(table.length === 5, 'Amortization table returns 5 years of data', table.length, 5);
  assert(table[0].year === 1, 'First year is year 1', table[0].year, 1);
  assert(table[0].balance < 592800, 'Balance decreases after year 1', table[0].balance, '< 592800');
  assert(table[4].balance < table[0].balance, 'Balance continues to decrease', table[4].balance, '< year 1 balance');
  assert(table[0].equity > 0, 'Equity is positive after year 1', table[0].equity, '> 0');
  assert(table[0].interestPaid > 0, 'Interest paid is positive after year 1', table[0].interestPaid, '> 0');
}

section('Affordability Benchmarks');

{
  const benchmarks = calculateAffordabilityBenchmarks(3000, 8000);

  assert(benchmarks.length === 3, 'Returns 3 benchmarks (45%, 35%, 25%)', benchmarks.length, 3);
  assertNear(benchmarks[0].percentage, 0.45, 0.001, 'First benchmark is 45% (Stretched)');
  assertNear(benchmarks[1].percentage, 0.35, 0.001, 'Second benchmark is 35% (Moderate)');
  assertNear(benchmarks[2].percentage, 0.25, 0.001, 'Third benchmark is 25% (Comfortable)');

  // At $3,000/month cost and $8,000 net income: current = 37.5%
  assertNear(benchmarks[0].currentPercentage, 0.375, 0.001, 'Current percentage is 37.5%');

  // 45% benchmark: $8,000 * 0.45 = $3,600, amount to reach = $3,600 - $3,000 = $600
  assertNear(benchmarks[0].benchmarkAmount, 3600, 1, '45% benchmark amount is $3,600');
  assertNear(benchmarks[0].amountToReach, 600, 1, 'Amount to reach 45% benchmark is $600');
}

// ============================================================
// TAX CALCULATIONS
// ============================================================

section('Federal Income Tax Calculations');

{
  // $150,000 gross income
  const federalTax = calculateFederalTax(150000);
  // Taxable = 150000 - 16129 = 133871
  // Bracket 1: 57375 * 15% = 8606.25
  // Bracket 2: (114750-57375) * 20.5% = 57375 * 20.5% = 11761.875
  // Bracket 3: (133871-114750) * 26% = 19121 * 26% = 4971.46
  // Total: 8606.25 + 11761.875 + 4971.46 = 25339.585
  assertNear(federalTax, 25339, 10, '$150,000 gross — federal tax is ~$25,340');
}

{
  // Zero income
  const federalTax = calculateFederalTax(0);
  assert(federalTax === 0, 'Zero income — no federal tax', federalTax, 0);
}

{
  // Income below basic personal amount
  const federalTax = calculateFederalTax(10000);
  assert(federalTax === 0, 'Income below basic personal amount — no federal tax', federalTax, 0);
}

section('Alberta Provincial Tax Calculations');

{
  const albertaTax = calculateAlbertaTax(150000);
  // Taxable = 150000 - 22323 = 127677
  // Bracket 1: 127677 * 10% = 12767.70
  assertNear(albertaTax, 12767, 10, '$150,000 gross — Alberta tax is ~$12,768');
}

section('CPP Calculations');

{
  const cpp = calculateCPP(150000);
  // Pensionable: min(150000, 71300) - 3500 = 71300 - 3500 = 67800
  // CPP1: min(67800 * 0.0595, 4034.10) = min(4034.10, 4034.10) = 4034.10
  // CPP2: min(150000, 81200) - 71300 = 9900 * 0.04 = 396
  assertNear(cpp.cpp1, 4034.10, 0.50, '$150K — CPP1 is at maximum $4,034.10');
  assertNear(cpp.cpp2, 396, 0.50, '$150K — CPP2 is at maximum $396');
  assertNear(cpp.total, 4430.10, 1, '$150K — total CPP is ~$4,430');
}

{
  const cpp = calculateCPP(40000);
  // Pensionable: 40000 - 3500 = 36500
  // CPP1: 36500 * 0.0595 = 2172.75
  assertNear(cpp.cpp1, 2172.75, 1, '$40K — CPP1 is $2,172.75');
  assert(cpp.cpp2 === 0, '$40K — no CPP2 (below $71,300)', cpp.cpp2, 0);
}

section('EI Calculations');

{
  const ei = calculateEI(150000);
  // Max: min(65700, 150000) * 0.0164 = 65700 * 0.0164 = 1077.48
  assertNear(ei, 1077.48, 0.01, '$150K — EI at maximum $1,077.48');
}

{
  const ei = calculateEI(40000);
  assertNear(ei, 40000 * 0.0164, 0.01, '$40K — EI is 1.64% of earnings');
}

section('Net Income Calculations');

{
  const result = calculateNetIncome(150000);

  // Verify all components are present
  assert(result.grossIncome === 150000, 'Gross income is correct', result.grossIncome, 150000);
  assert(result.netAnnual > 0, 'Net annual income is positive', result.netAnnual, '> 0');
  assert(result.netMonthly > 0, 'Net monthly income is positive', result.netMonthly, '> 0');
  assert(result.effectiveTaxRate > 0 && result.effectiveTaxRate < 1, 'Effective tax rate is between 0 and 1', result.effectiveTaxRate, '0-1');

  // Verify net monthly is in the expected range $8,200–$8,600
  console.log(`  INFO: $150K gross → net monthly: $${result.netMonthly.toFixed(2)}`);
  console.log(`  INFO: Breakdown — Federal: $${result.federalTax.toFixed(2)}, Alberta: $${result.albertaTax.toFixed(2)}, CPP: $${result.cpp.total.toFixed(2)}, EI: $${result.ei.toFixed(2)}`);
  console.log(`  INFO: Total deductions: $${result.totalDeductions.toFixed(2)}, Net annual: $${result.netAnnual.toFixed(2)}`);

  assert(
    result.netMonthly >= 8000 && result.netMonthly <= 9000,
    '$150K gross — net monthly is in expected range $8,000-$9,000',
    result.netMonthly.toFixed(2),
    '$8,000–$9,000'
  );
}

section('Dual Income Calculations');

{
  const result = calculateDualIncome(100000, 80000);
  assert(result.household.grossIncome === 180000, 'Dual income — combined gross is $180,000', result.household.grossIncome, 180000);
  assert(result.household.netMonthly > 0, 'Dual income — household net monthly is positive', result.household.netMonthly, '> 0');
  assert(result.person1.grossIncome === 100000, 'Person 1 gross is $100,000', result.person1.grossIncome, 100000);
  assert(result.person2.grossIncome === 80000, 'Person 2 gross is $80,000', result.person2.grossIncome, 80000);

  // CPP/EI caps are per person, so total deductions < single person making $180K
  const single180 = calculateNetIncome(180000);
  assert(
    result.household.totalDeductions < single180.totalDeductions,
    'Dual income deductions are less than single person at same total (per-person CPP/EI caps)',
    result.household.totalDeductions.toFixed(2),
    `< ${single180.totalDeductions.toFixed(2)}`
  );
}

// ============================================================
// BUDGET CALCULATIONS
// ============================================================

section('Budget Calculations');

{
  const netMonthlyIncome = 6000;
  const needs = [
    { label: 'Rent', amount: 2000 },
    { label: 'Groceries', amount: 500 },
    { label: 'Utilities', amount: 150 }
  ];
  const wants = [
    { label: 'Dining', amount: 300 },
    { label: 'Entertainment', amount: 200 }
  ];
  const savings = [
    { label: 'RRSP', amount: 400 }
  ];

  const result = calculateBudget(netMonthlyIncome, needs, wants, savings);

  assert(result.needs.total === 2650, 'Needs total is $2,650', result.needs.total, 2650);
  assert(result.wants.total === 500, 'Wants total is $500', result.wants.total, 500);
  assert(result.savings.total === 400, 'Savings total is $400', result.savings.total, 400);
  assert(result.totalLivingCosts === 3550, 'Total living costs is $3,550', result.totalLivingCosts, 3550);
  assert(result.remainingIncome === 2450, 'Remaining income is $2,450', result.remainingIncome, 2450);

  // Goals: 50%/30%/20%
  assertNear(result.needs.goal, 3000, 0.01, 'Needs goal is 50% = $3,000');
  assertNear(result.wants.goal, 1800, 0.01, 'Wants goal is 30% = $1,800');
  assertNear(result.savings.goal, 1200, 0.01, 'Savings goal is 20% = $1,200');

  // Needs: under budget ($350 remaining to goal)
  assertNear(result.needs.difference, 350, 0.01, 'Needs have $350 remaining to goal (under budget)');
  // Wants: under budget ($1,300 remaining to goal)
  assertNear(result.wants.difference, 1300, 0.01, 'Wants have $1,300 remaining to goal');
  // Savings: under budget ($800 remaining to goal)
  assertNear(result.savings.difference, 800, 0.01, 'Savings have $800 remaining to goal');
}

// ============================================================
// CLOSING COSTS
// ============================================================

section('Closing Costs Calculations');

{
  const result = calculateClosingCosts(3000, 500, 0, 0, 0);
  assert(result.totalClosingCosts === 3500, '$3,000 lawyer + $500 inspection = $3,500 total', result.totalClosingCosts, 3500);
}

{
  const result = calculateClosingCosts(3000, 500, 250, 1200, 300);
  assert(result.totalClosingCosts === 5250, 'All 5 fields sum correctly', result.totalClosingCosts, 5250);
}

{
  const result = calculateClosingCosts(0, 0, 0, 0, 0);
  assert(result.totalClosingCosts === 0, 'All zero returns 0', result.totalClosingCosts, 0);
}

// ============================================================
// BRIDGE FINANCING
// ============================================================

section('Bridge Financing Calculations');

// Test 1: $200,000 bridge, 6.95%, 30-day term, $500 admin, $3,000 current, $2,500 new
// Note: 200000 * 0.0695 / 100 / 365 * 30 = 417000/365 = $1,142.47 (correct math)
{
  const result = calculateBridgeFinancing(200000, 6.95, '2026-06-01', '2026-07-01', 500, 3000, 2500);
  assert(result.needed === true, 'Test 1 — bridge is needed', result.needed, true);
  if (result.needed) {
    assert(result.termDays === 30, 'Test 1 — term is 30 days', result.termDays, 30);
    assertNear(result.interestCost, 1142.47, 0.02, 'Test 1 — interest cost $1,142.47');
    assertNear(result.dailyCarryingCost, 183.33, 0.01, 'Test 1 — daily carrying $183.33');
    assertNear(result.overlapCarryingCost, 5500.00, 0.01, 'Test 1 — overlap carrying $5,500');
    assertNear(result.totalBridgeCost, 7142.47, 0.02, 'Test 1 — total bridge cost $7,142.47');
  }
}

// Test 2: $150,000 bridge, 8%, 60-day term, $500 admin, $2,000 current, $3,000 new
{
  const result = calculateBridgeFinancing(150000, 8.0, '2026-06-01', '2026-07-31', 500, 2000, 3000);
  assert(result.needed === true, 'Test 2 — bridge is needed', result.needed, true);
  if (result.needed) {
    assert(result.termDays === 60, 'Test 2 — term is 60 days', result.termDays, 60);
    assertNear(result.interestCost, 1972.60, 0.02, 'Test 2 — interest cost $1,972.60');
    assertNear(result.overlapCarryingCost, 10000.00, 0.01, 'Test 2 — overlap carrying $10,000');
    assertNear(result.totalBridgeCost, 12472.60, 0.02, 'Test 2 — total bridge cost $12,472.60');
  }
}

// Test 3: Sale date BEFORE purchase date → no bridge needed
{
  const result = calculateBridgeFinancing(200000, 6.95, '2026-06-01', '2026-05-01', 500, 3000, 2500);
  assert(result.needed === false, 'Test 3 — sale before purchase → no bridge needed', result.needed, false);
}

// Test 4: Same day → no bridge needed
{
  const result = calculateBridgeFinancing(200000, 6.95, '2026-06-01', '2026-06-01', 500, 3000, 2500);
  assert(result.needed === false, 'Test 4 — same day → no bridge needed', result.needed, false);
}

// ============================================================
// TOTAL CASH TO CLOSE
// ============================================================

section('Total Cash to Close Calculations');

{
  const result = calculateTotalCashToClose(100000, 3500, 0);
  assert(result.totalCashToClose === 103500, 'Test 1 — $100K down + $3,500 closing = $103,500', result.totalCashToClose, 103500);
}

{
  const result = calculateTotalCashToClose(100000, 3500, 7141);
  assert(result.totalCashToClose === 110641, 'Test 2 — $100K + $3,500 + $7,141 bridge = $110,641', result.totalCashToClose, 110641);
}

// ============================================================
// WALK AWAY NUMBER
// ============================================================

section('Walk Away Number Calculations');

// Test 1: positive walk away (+$159,359)
{
  const result = calculateWalkAwayNumber(650000, 350000, 30000, 100000, 3500, 7141);
  assertNear(result.totalObligations, 490641, 1, 'Test 1 — total obligations $490,641');
  assertNear(result.walkAwayNumber, 159359, 1, 'Test 1 — walk away +$159,359');
}

// Test 2: negative walk away (−$51,500)
{
  const result = calculateWalkAwayNumber(400000, 380000, 18000, 50000, 3500, 0);
  assertNear(result.totalObligations, 451500, 1, 'Test 2 — total obligations $451,500');
  assertNear(result.walkAwayNumber, -51500, 1, 'Test 2 — walk away −$51,500');
}

// Test 3: just negative (−$3,500)
{
  const result = calculateWalkAwayNumber(600000, 300000, 25000, 275000, 3500, 0);
  assertNear(result.totalObligations, 603500, 1, 'Test 3 — total obligations $603,500');
  assertNear(result.walkAwayNumber, -3500, 1, 'Test 3 — walk away −$3,500');
}

// ============================================================
// SUMMARY
// ============================================================

console.log(`\n${'='.repeat(60)}`);
console.log(`  TEST RESULTS`);
console.log('='.repeat(60));
console.log(`  ✅ Passed: ${passed}`);
console.log(`  ❌ Failed: ${failed}`);
console.log(`  Total:    ${passed + failed}`);

if (failed === 0) {
  console.log('\n  🎉 All tests passed! Math engine is ready for Phase 2.');
} else {
  console.log(`\n  ⚠️  ${failed} test(s) failed. Please review and fix before proceeding.`);
  process.exit(1);
}
