import { useState, useMemo } from 'react';
import {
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
} from '@/lib/mortgageCalc';
import { calculateNetIncome, calculateDualIncome } from '@/lib/taxCalc';
import { calculateBudget, type BudgetItem } from '@/lib/budgetCalc';

export type { BudgetItem };

export function useCalculatorState() {
  const [purchasePrice, setPurchasePrice] = useState(600000);
  const [downPayment, setDownPayment] = useState(60000);
  const [interestRate, setInterestRate] = useState(4.0);
  const [amortization, setAmortization] = useState(25);
  const [millRate, setMillRate] = useState(6.2);
  const [condoFees, setCondoFees] = useState(0);
  const [insurance, setInsurance] = useState(3500);
  const heatAllowance = 150;
  const [otherDebt, setOtherDebt] = useState(0);
  const [income1, setIncome1] = useState(150000);
  const [hasIncome2, setHasIncome2] = useState(false);
  const [income2, setIncome2] = useState(0);
  const [rentalIncome, setRentalIncome] = useState(0);
  const [overrideNet, setOverrideNet] = useState(false);
  const [manualNet, setManualNet] = useState(0);

  const [needsData, setNeedsData] = useState<BudgetItem[]>([
    { label: 'Utilities', amount: 0 },
    { label: 'Groceries', amount: 0 },
    { label: 'Car Payment', amount: 0 },
    { label: 'Insurance (auto/life)', amount: 0 },
    { label: 'Cell Phone', amount: 0 },
    { label: 'Child Care', amount: 0 },
    { label: 'Credit Card', amount: 0 },
    { label: 'Other 1', amount: 0, editable: true },
    { label: 'Other 2', amount: 0, editable: true },
  ]);

  const [wantsData, setWantsData] = useState<BudgetItem[]>([
    { label: 'Clothing', amount: 0 },
    { label: 'Subscriptions', amount: 0 },
    { label: 'Entertainment', amount: 0 },
    { label: 'Future Travel', amount: 0 },
    { label: 'Other 1', amount: 0, editable: true },
    { label: 'Other 2', amount: 0, editable: true },
  ]);

  const [savingsData, setSavingsData] = useState<BudgetItem[]>([
    { label: 'Savings', amount: 0 },
    { label: 'Investments', amount: 0 },
    { label: 'Donations/Debt', amount: 0 },
    { label: 'Other 1', amount: 0, editable: true },
    { label: 'Other 2', amount: 0, editable: true },
  ]);

  const { netMonthly, grossHousehold, effectiveTaxRate } = useMemo(() => {
    let baseNetMonthly = 0;
    let baseGross = income1;
    let taxRate = 0;
    if (hasIncome2) {
      const dual = calculateDualIncome(income1, income2);
      baseNetMonthly = dual.household.netMonthly;
      baseGross = dual.household.grossIncome;
      taxRate = dual.household.effectiveTaxRate;
    } else {
      const single = calculateNetIncome(income1);
      baseNetMonthly = single.netMonthly;
      taxRate = single.effectiveTaxRate;
    }
    const finalNetMonthly = overrideNet ? manualNet : baseNetMonthly;
    return { netMonthly: finalNetMonthly, grossHousehold: baseGross, effectiveTaxRate: taxRate };
  }, [income1, hasIncome2, income2, overrideNet, manualNet]);

  const mortgageCalcs = useMemo(() => {
    const minDown = calculateMinDownPayment(purchasePrice);
    const cmhcResult = calculateCMHC(purchasePrice, downPayment);
    const cmhcError = typeof cmhcResult === 'object' ? cmhcResult.error : null;
    const cmhcAmount = typeof cmhcResult === 'number' ? cmhcResult : 0;
    const principal = purchasePrice - downPayment + cmhcAmount;
    const monthlyPI = calculateMonthlyPayment(principal, interestRate / 100, amortization);
    const propertyTax = calculatePropertyTax(purchasePrice, millRate);
    const totalMonthlyCost = calculateTotalMonthlyCost(monthlyPI, propertyTax.monthly, condoFees, insurance);
    const stressRate = calculateStressTestRate(interestRate / 100);
    const stressPI = calculateMonthlyPayment(principal, stressRate, amortization);
    const grossMonthlyIncome = grossHousehold / 12;
    const monthlyRental = rentalIncome / 12;
    const gds = calculateGDS(stressPI, propertyTax.monthly, condoFees, heatAllowance, grossMonthlyIncome, monthlyRental);
    const gdsNumerator = stressPI + propertyTax.monthly + condoFees * 0.5 + heatAllowance;
    const maxGdsAmount = (grossMonthlyIncome + monthlyRental * 0.5) * 0.39;
    const tds = calculateTDS(gdsNumerator, otherDebt, grossMonthlyIncome, monthlyRental);
    const tdsNumerator = gdsNumerator + otherDebt;
    const maxTdsAmount = (grossMonthlyIncome + monthlyRental * 0.5) * 0.44;
    const amortizationTable = calculateAmortizationTable(principal, interestRate / 100, amortization, 5);
    const affordability = calculateAffordabilityBenchmarks(totalMonthlyCost, netMonthly);
    const downPaymentPercent = purchasePrice > 0 ? (downPayment / purchasePrice) * 100 : 0;
    return {
      minDown, cmhcError, cmhcAmount, principal, monthlyPI, propertyTax, totalMonthlyCost,
      stressRate, gds, gdsNumerator, maxGdsAmount, tds, tdsNumerator, maxTdsAmount,
      amortizationTable, affordability, downPaymentPercent,
    };
  }, [purchasePrice, downPayment, interestRate, amortization, millRate, condoFees, insurance, otherDebt, grossHousehold, rentalIncome, netMonthly]);

  const budget = useMemo(() => {
    const completeNeeds = [
      { label: 'Total Mortgage', amount: mortgageCalcs.totalMonthlyCost, editable: false },
      ...needsData,
    ];
    return calculateBudget(netMonthly, completeNeeds, wantsData, savingsData);
  }, [netMonthly, mortgageCalcs.totalMonthlyCost, needsData, wantsData, savingsData]);

  const updateBudgetList = (
    listType: 'needs' | 'wants' | 'savings',
    index: number,
    field: 'amount' | 'label',
    value: number | string
  ) => {
    const setter = listType === 'needs' ? setNeedsData : listType === 'wants' ? setWantsData : setSavingsData;
    setter(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const getCalculationData = () => ({
    purchasePrice,
    downPayment,
    downPaymentPercent: mortgageCalcs.downPaymentPercent,
    interestRate,
    amortization,
    millRate,
    condoFees,
    insurance,
    otherDebt,
    monthlyPI: mortgageCalcs.monthlyPI,
    totalMonthlyCost: mortgageCalcs.totalMonthlyCost,
    cmhcAmount: mortgageCalcs.cmhcAmount,
    grossHousehold,
    netMonthly,
    effectiveTaxRate,
    housingPercent: netMonthly > 0 ? (mortgageCalcs.totalMonthlyCost / netMonthly) * 100 : 0,
    gds: mortgageCalcs.gds,
    tds: mortgageCalcs.tds,
    stressRate: mortgageCalcs.stressRate * 100,
    income1,
    hasIncome2,
    income2: hasIncome2 ? income2 : 0,
    rentalIncome,
    budget: {
      needsTotal: budget.needs.total,
      needsPct: budget.needs.percentage,
      wantsTotal: budget.wants.total,
      wantsPct: budget.wants.percentage,
      savingsTotal: budget.savings.total,
      savingsPct: budget.savings.percentage,
      totalLivingCosts: budget.totalLivingCosts,
      remainingIncome: budget.remainingIncome,
    },
    needsItems: needsData.filter(i => i.amount > 0).map(i => ({ label: i.label, amount: i.amount })),
    wantsItems: wantsData.filter(i => i.amount > 0).map(i => ({ label: i.label, amount: i.amount })),
    savingsItems: savingsData.filter(i => i.amount > 0).map(i => ({ label: i.label, amount: i.amount })),
    amortizationTable: mortgageCalcs.amortizationTable.map(r => ({
      year: r.year,
      balance: r.balance,
      equity: r.equity,
      interestPaid: r.interestPaid,
    })),
  });

  return {
    state: {
      purchasePrice, downPayment, interestRate, amortization, millRate, condoFees,
      insurance, otherDebt, income1, hasIncome2, income2, rentalIncome,
      overrideNet, manualNet, needsData, wantsData, savingsData, heatAllowance,
    },
    setters: {
      setPurchasePrice, setDownPayment, setInterestRate, setAmortization, setMillRate,
      setCondoFees, setInsurance, setOtherDebt, setIncome1, setHasIncome2, setIncome2,
      setRentalIncome, setOverrideNet, setManualNet, updateBudgetList,
    },
    computed: { netMonthly, grossHousehold, effectiveTaxRate, mortgageCalcs, budget },
    getCalculationData,
  };
}

export type CalculatorStateReturn = ReturnType<typeof useCalculatorState>;
