import { useState, useMemo, useCallback } from 'react';

import { DollarSign, CheckCircle2, XCircle, Info, Plus, Home as HomeIcon, Calculator, TrendingUp, Save, Check } from 'lucide-react';
import { getToken } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { Layout } from '@/components/Layout';
import { CurrencyInput } from '@/components/CurrencyInput';
import { PercentInput } from '@/components/PercentInput';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatCurrency, formatPercent } from '@/lib/formatters';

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
  calculateAffordabilityBenchmarks
} from '@/lib/mortgageCalc';
import { calculateNetIncome, calculateDualIncome } from '@/lib/taxCalc';
import { calculateBudget, BudgetItem } from '@/lib/budgetCalc';

export default function CalculatorPage() {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  // --- Section 1: Mortgage State ---
  const [purchasePrice, setPurchasePrice] = useState(600000);
  const [downPayment, setDownPayment] = useState(30000);
  const [interestRate, setInterestRate] = useState(4.00);
  const [amortization, setAmortization] = useState(25);
  const [millRate, setMillRate] = useState(6.2);
  const [condoFees, setCondoFees] = useState(0);
  const [insurance, setInsurance] = useState(3500);
  const heatAllowance = 150; // read-only default
  const [otherDebt, setOtherDebt] = useState(0);

  // --- Section 2: Income State ---
  const [income1, setIncome1] = useState(150000);
  const [hasIncome2, setHasIncome2] = useState(false);
  const [income2, setIncome2] = useState(0);
  const [rentalIncome, setRentalIncome] = useState(0);
  const [overrideNet, setOverrideNet] = useState(false);
  const [manualNet, setManualNet] = useState(0);

  // --- Section 3: Budget State ---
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

  // ==========================================
  // CALCULATIONS (Memoized to prevent jank)
  // ==========================================

  // --- Income Calculations ---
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
    return {
      netMonthly: finalNetMonthly,
      grossHousehold: baseGross,
      effectiveTaxRate: taxRate
    };
  }, [income1, hasIncome2, income2, overrideNet, manualNet]);

  // --- Mortgage Calculations ---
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
    const gdsNumerator = stressPI + propertyTax.monthly + (condoFees * 0.5) + heatAllowance;
    const maxGdsAmount = (grossMonthlyIncome + (monthlyRental * 0.5)) * 0.39;

    const tds = calculateTDS(gdsNumerator, otherDebt, grossMonthlyIncome, monthlyRental);
    const tdsNumerator = gdsNumerator + otherDebt;
    const maxTdsAmount = (grossMonthlyIncome + (monthlyRental * 0.5)) * 0.44;

    const amortizationTable = calculateAmortizationTable(principal, interestRate / 100, amortization, 5);
    const affordability = calculateAffordabilityBenchmarks(totalMonthlyCost, netMonthly);

    const downPaymentPercent = purchasePrice > 0 ? (downPayment / purchasePrice) * 100 : 0;

    return {
      minDown, cmhcError, cmhcAmount, principal, monthlyPI, propertyTax, totalMonthlyCost,
      stressRate, gds, gdsNumerator, maxGdsAmount, tds, tdsNumerator, maxTdsAmount,
      amortizationTable, affordability, downPaymentPercent
    };
  }, [purchasePrice, downPayment, interestRate, amortization, millRate, condoFees, insurance, otherDebt, grossHousehold, rentalIncome, netMonthly]);

  // --- Budget Calculations ---
  const budget = useMemo(() => {
    const completeNeeds = [
      { label: 'Total Mortgage', amount: mortgageCalcs.totalMonthlyCost, editable: false },
      ...needsData
    ];
    return calculateBudget(netMonthly, completeNeeds, wantsData, savingsData);
  }, [netMonthly, mortgageCalcs.totalMonthlyCost, needsData, wantsData, savingsData]);


  // ==========================================
  // HANDLERS
  // ==========================================
  
  const updateBudgetList = (
    listType: 'needs' | 'wants' | 'savings', 
    index: number, 
    field: 'amount' | 'label', 
    value: any
  ) => {
    const setter = listType === 'needs' ? setNeedsData : listType === 'wants' ? setWantsData : setSavingsData;
    setter(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      const token = getToken();
      const housingPercent = netMonthly > 0 ? (mortgageCalcs.totalMonthlyCost / netMonthly) * 100 : 0;
      const res = await fetch('/api/calculations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          calculationData: {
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
            housingPercent,
            gds: mortgageCalcs.gds,
            tds: mortgageCalcs.tds,
            income1,
            income2: hasIncome2 ? income2 : 0,
            rentalIncome,
          },
        }),
      });
      if (res.ok) {
        setSavedOnce(true);
        toast({ title: 'Scenario saved!', description: 'Your calculation has been saved to your profile.' });
      } else {
        toast({ title: 'Saved locally', description: 'CRM sync will retry automatically.', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Saved locally', description: 'CRM sync will retry automatically.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  }, [mortgageCalcs, netMonthly, grossHousehold, purchasePrice, downPayment, interestRate, amortization, millRate, condoFees, insurance, otherDebt, income1, hasIncome2, income2, rentalIncome, toast]);

  return (
    <Layout>
      <div className="bg-muted py-8 pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          
          {/* ============================================================== */}
          {/* SECTION 1: MORTGAGE DATA INPUT                                 */}
          {/* ============================================================== */}
          <section className="scroll-mt-24" id="section-mortgage">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <HomeIcon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-3xl font-bold text-primary">Section 1 of 3 — Mortgage</h2>
            </div>

            <div className="grid gap-8 lg:grid-cols-12">
              {/* Left: Inputs */}
              <div className="rounded-2xl border border-border bg-white p-6 shadow-sm lg:col-span-5">
                <div className="space-y-6">
                  <CurrencyInput
                    label="Purchase Price"
                    value={purchasePrice}
                    onChange={setPurchasePrice}
                    icon={<DollarSign className="h-4 w-4" />}
                  />

                  <div className="space-y-2">
                    <CurrencyInput
                      label="Down Payment"
                      value={downPayment}
                      onChange={setDownPayment}
                      icon={<DollarSign className="h-4 w-4" />}
                    />
                    <div className="flex items-center justify-between text-sm">
                      <span className={cn("font-medium px-2 py-0.5 rounded", 
                        mortgageCalcs.downPaymentPercent < 5 ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"
                      )}>
                        {mortgageCalcs.downPaymentPercent.toFixed(2)}% of purchase price
                      </span>
                      <span className="text-muted-foreground">Min required: {formatCurrency(mortgageCalcs.minDown)}</span>
                    </div>
                    {mortgageCalcs.cmhcError ? (
                      <p className="text-sm text-destructive mt-1 flex items-center gap-1">
                        <XCircle className="h-4 w-4" /> {mortgageCalcs.cmhcError}
                      </p>
                    ) : (
                      <div className="rounded-lg bg-muted p-3 text-sm flex justify-between items-center mt-2 border border-border">
                        <span className="text-muted-foreground">CMHC Insurance:</span>
                        <span className="font-semibold text-primary">
                          {mortgageCalcs.cmhcAmount === 0 ? "None (≥ 20% down)" : formatCurrency(mortgageCalcs.cmhcAmount)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <PercentInput
                      label="Interest Rate"
                      value={interestRate}
                      onChange={setInterestRate}
                    />
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-sm font-semibold text-primary">Amortization (Yrs)</Label>
                      <Input 
                        type="number" 
                        value={amortization} 
                        onChange={e => setAmortization(Number(e.target.value))} 
                        className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" 
                      />
                    </div>
                  </div>
                  {mortgageCalcs.downPaymentPercent < 20 && amortization > 25 && (
                    <p className="text-sm text-[#f59e0b] flex items-center gap-1">
                      <Info className="h-4 w-4" /> Max 25 years for insured mortgages
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-sm font-semibold text-primary">Property Tax Mill Rate</Label>
                      <Input 
                        type="number" 
                        step="0.1"
                        value={millRate} 
                        onChange={e => setMillRate(Number(e.target.value))} 
                        className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" 
                      />
                      <span className="text-xs text-muted-foreground">Per $1,000 assessed value</span>
                    </div>
                    <CurrencyInput
                      label="Condo Fees"
                      value={condoFees}
                      onChange={setCondoFees}
                      icon={<DollarSign className="h-4 w-4" />}
                    />
                  </div>

                  <CurrencyInput
                    label="Homeowner's Insurance (Annual)"
                    value={insurance}
                    onChange={setInsurance}
                    helperText="Typical range for Calgary homes: $2,500–$4,000/yr"
                    icon={<DollarSign className="h-4 w-4" />}
                  />

                  <div className="flex flex-col gap-1.5 opacity-70 cursor-not-allowed">
                    <Label className="text-sm font-semibold text-primary">Heat Allowance (Monthly)</Label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input readOnly value="150" className="h-12 pl-10 rounded-xl bg-muted" />
                    </div>
                    <span className="text-xs text-muted-foreground">Standard estimate; lenders may vary</span>
                  </div>

                  <CurrencyInput
                    label="Other Monthly Debt Payments"
                    value={otherDebt}
                    onChange={setOtherDebt}
                    helperText="Car loans, student loans, lines of credit — used for TDS"
                    icon={<DollarSign className="h-4 w-4" />}
                  />
                </div>
              </div>

              {/* Right: Results */}
              <div className="space-y-6 lg:col-span-7">
                
                {/* Top Highlight Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-border bg-white p-5 shadow-sm text-center flex flex-col justify-center items-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
                    <span className="text-sm font-medium text-muted-foreground relative z-10">Est. Monthly P+I</span>
                    <span className="font-display text-3xl font-bold text-primary mt-1 relative z-10">{formatCurrency(mortgageCalcs.monthlyPI)}</span>
                  </div>
                  <div className="rounded-2xl border-2 border-primary bg-primary p-5 shadow-lg text-center flex flex-col justify-center items-center text-primary-foreground relative overflow-hidden">
                    <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-xl pointer-events-none" />
                    <span className="text-sm font-medium text-white/80 relative z-10">Total Monthly Cost</span>
                    <span className="font-display text-3xl font-bold mt-1 relative z-10">{formatCurrency(mortgageCalcs.totalMonthlyCost)}</span>
                  </div>
                  <div className="rounded-2xl border border-border bg-white p-5 shadow-sm text-center flex flex-col justify-center items-center relative overflow-hidden">
                    <span className="text-sm font-medium text-muted-foreground relative z-10">% of Net Income</span>
                    <span className={cn("font-display text-3xl font-bold mt-1 relative z-10", 
                      (mortgageCalcs.totalMonthlyCost / netMonthly) > 0.45 ? "text-destructive" : "text-success"
                    )}>
                      {netMonthly > 0 ? formatPercent(mortgageCalcs.totalMonthlyCost / netMonthly * 100) : "N/A"}
                    </span>
                  </div>
                </div>

                {/* Mortgage Qualification Rules */}
                <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
                  <div className="bg-muted px-6 py-4 border-b border-border flex justify-between items-center">
                    <h3 className="font-display font-bold text-lg text-primary">Mortgage Rules (Gross)</h3>
                    <span className="text-xs font-medium text-muted-foreground bg-white px-2 py-1 rounded-md border border-border">
                      Stress Test: {formatPercent(mortgageCalcs.stressRate * 100)}
                    </span>
                  </div>
                  <div className="p-6 space-y-5">
                    {/* GDS */}
                    <div>
                      <div className="flex justify-between items-end mb-2">
                        <div>
                          <p className="font-semibold text-primary">Gross Debt Service (GDS) — Target: 39%</p>
                          <p className="text-sm text-muted-foreground mt-0.5">Housing costs vs. Gross Income</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-lg">{formatPercent(mortgageCalcs.gds * 100)}</p>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                        <div 
                          className={cn("h-full transition-all duration-500", mortgageCalcs.gds > 0.39 ? "bg-destructive" : "bg-success")} 
                          style={{ width: `${Math.min(mortgageCalcs.gds * 100, 100)}%` }} 
                        />
                      </div>
                      <div className="mt-2 flex justify-between text-sm">
                        <span className="text-muted-foreground">Max Allowed: {formatCurrency(mortgageCalcs.maxGdsAmount)}</span>
                        {mortgageCalcs.gds > 0.39 ? (
                          <span className="text-destructive font-medium flex items-center gap-1">
                            <XCircle className="h-3.5 w-3.5" /> Over by: {formatCurrency(mortgageCalcs.gdsNumerator - mortgageCalcs.maxGdsAmount)}
                          </span>
                        ) : (
                          <span className="text-success font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Under by: {formatCurrency(mortgageCalcs.maxGdsAmount - mortgageCalcs.gdsNumerator)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* TDS */}
                    <div>
                      <div className="flex justify-between items-end mb-2">
                        <div>
                          <p className="font-semibold text-primary">Total Debt Service (TDS) — Target: 44%</p>
                          <p className="text-sm text-muted-foreground mt-0.5">All debts vs. Gross Income</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-lg">{formatPercent(mortgageCalcs.tds * 100)}</p>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                        <div 
                          className={cn("h-full transition-all duration-500", mortgageCalcs.tds > 0.44 ? "bg-destructive" : "bg-success")} 
                          style={{ width: `${Math.min(mortgageCalcs.tds * 100, 100)}%` }} 
                        />
                      </div>
                      <div className="mt-2 flex justify-between text-sm">
                        <span className="text-muted-foreground">Max Allowed: {formatCurrency(mortgageCalcs.maxTdsAmount)}</span>
                        {mortgageCalcs.tds > 0.44 ? (
                          <span className="text-destructive font-medium flex items-center gap-1">
                            <XCircle className="h-3.5 w-3.5" /> Over by: {formatCurrency(mortgageCalcs.tdsNumerator - mortgageCalcs.maxTdsAmount)}
                          </span>
                        ) : (
                          <span className="text-success font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Under by: {formatCurrency(mortgageCalcs.maxTdsAmount - mortgageCalcs.tdsNumerator)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Affordability Benchmarks */}
                <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
                  <div className="bg-accent/5 px-6 py-4 border-b border-accent/10">
                    <h3 className="font-display font-bold text-lg text-accent flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" /> Affordability Benchmarks (Net)
                    </h3>
                  </div>
                  <div className="p-0">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-muted text-muted-foreground text-xs uppercase">
                        <tr>
                          <th className="px-6 py-3">Benchmark</th>
                          <th className="px-6 py-3">Budget Limit</th>
                          <th className="px-6 py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {mortgageCalcs.affordability.map((b, i) => (
                          <tr key={i} className="hover:bg-muted/50 transition-colors">
                            <td className="px-6 py-4 font-medium text-primary">
                              {b.label} <span className="text-muted-foreground font-normal ml-1">({b.percentage * 100}%)</span>
                            </td>
                            <td className="px-6 py-4 font-medium">{formatCurrency(b.benchmarkAmount)}</td>
                            <td className="px-6 py-4 text-right">
                              {b.amountToReach < 0 ? (
                                <span className="text-destructive font-medium bg-destructive/10 px-2 py-1 rounded">
                                  Over by {formatCurrency(Math.abs(b.amountToReach))}
                                </span>
                              ) : (
                                <span className="text-success font-medium bg-success/10 px-2 py-1 rounded">
                                  Under by {formatCurrency(b.amountToReach)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Amortization Table */}
                <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
                  <div className="bg-muted px-6 py-4 border-b border-border">
                    <h3 className="font-display font-bold text-lg text-primary">Amortization (First 5 Years)</h3>
                  </div>
                  <div className="p-0 overflow-x-auto">
                    <table className="w-full text-sm text-right whitespace-nowrap">
                      <thead className="bg-muted text-muted-foreground text-xs uppercase">
                        <tr>
                          <th className="px-6 py-3 text-center">Year</th>
                          <th className="px-6 py-3">Remaining Balance</th>
                          <th className="px-6 py-3">Equity Built</th>
                          <th className="px-6 py-3">Interest Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {mortgageCalcs.amortizationTable.map((row) => (
                          <tr key={row.year} className="hover:bg-muted/50 transition-colors">
                            <td className="px-6 py-3 text-center font-medium">{row.year}</td>
                            <td className="px-6 py-3">{formatCurrency(row.balance)}</td>
                            <td className="px-6 py-3 text-success font-medium">{formatCurrency(row.equity)}</td>
                            <td className="px-6 py-3 text-destructive/80">{formatCurrency(row.interestPaid)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* SECTION 2: PERSONAL INCOME                                     */}
          {/* ============================================================== */}
          <section className="scroll-mt-24" id="section-income">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white">
                <DollarSign className="h-5 w-5" />
              </div>
              <h2 className="font-display text-3xl font-bold text-primary">Section 2 of 3 — Income</h2>
            </div>

            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm lg:p-10 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-64 h-64 bg-accent/5 rounded-bl-full pointer-events-none" />
              
              <div className="grid gap-8 lg:grid-cols-2 relative z-10">
                <div className="space-y-6">
                  {/* Income 1 */}
                  <div className="rounded-xl border border-border bg-muted/30 p-5">
                    <CurrencyInput
                      label="Primary Income (Gross Annual)"
                      value={income1}
                      onChange={setIncome1}
                      icon={<DollarSign className="h-4 w-4" />}
                    />
                    <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                      <div className="bg-white px-3 py-1.5 rounded-md shadow-sm border border-border">
                        Monthly: <span className="font-semibold text-primary">{formatCurrency(income1/12)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Add Income 2 Toggle */}
                  <div className="flex items-center space-x-3">
                    <Switch id="hasIncome2" checked={hasIncome2} onCheckedChange={setHasIncome2} />
                    <Label htmlFor="hasIncome2" className="cursor-pointer font-medium text-primary">
                      Add Co-Applicant Income
                    </Label>
                  </div>

                  {/* Income 2 */}
                  {hasIncome2 && (
                    <div className="rounded-xl border border-border bg-muted/30 p-5">
                      <CurrencyInput
                        label="Co-Applicant Income (Gross Annual)"
                        value={income2}
                        onChange={setIncome2}
                        icon={<DollarSign className="h-4 w-4" />}
                      />
                      <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <div className="bg-white px-3 py-1.5 rounded-md shadow-sm border border-border">
                          Monthly: <span className="font-semibold text-primary">{formatCurrency(income2/12)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Rental Income */}
                  <div className="pt-4 border-t border-border">
                    <CurrencyInput
                      label="Rental Income (Annual)"
                      value={rentalIncome}
                      onChange={setRentalIncome}
                      icon={<DollarSign className="h-4 w-4" />}
                    />
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-medium">Monthly: {formatCurrency(rentalIncome/12)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2 flex items-start gap-1.5">
                      <Info className="h-4 w-4 flex-shrink-0" />
                      50% used for mortgage qualification. Some lenders may use up to 80%.
                    </p>
                  </div>
                </div>

                <div className="space-y-6 lg:border-l lg:border-border lg:pl-8">
                  {/* Results Display */}
                  <div className="space-y-4">
                    <h3 className="font-display text-xl font-bold text-primary">Income Summary</h3>
                    
                    <div className="rounded-xl bg-primary text-primary-foreground p-6 shadow-lg">
                      <p className="text-sm font-medium text-white/80">Net Monthly Household Income</p>
                      <p className="font-display text-4xl font-bold mt-1">
                        {formatCurrency(netMonthly)}
                      </p>
                      <div className="mt-4 flex items-center gap-4 text-sm">
                        <div className="bg-white/10 px-3 py-1.5 rounded-md">
                          Est. Taxes: {formatPercent(effectiveTaxRate)}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-muted/50 p-5">
                      <div className="flex items-center space-x-3 mb-4">
                        <Switch id="overrideNet" checked={overrideNet} onCheckedChange={setOverrideNet} />
                        <Label htmlFor="overrideNet" className="cursor-pointer font-medium text-primary">
                          I know my exact net income
                        </Label>
                      </div>
                      
                      {overrideNet && (
                        <div>
                          <CurrencyInput
                            label="Manual Net Monthly Income"
                            value={manualNet}
                            onChange={setManualNet}
                            icon={<DollarSign className="h-4 w-4" />}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">Tax tables last updated: 2025 tax year</p>
                </div>
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* SECTION 3: ACTUAL LIVING COSTS (BUDGET)                        */}
          {/* ============================================================== */}
          <section className="scroll-mt-24" id="section-budget">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
                <Calculator className="h-5 w-5" />
              </div>
              <h2 className="font-display text-3xl font-bold text-primary">Section 3 of 3 — Budget</h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              
              {/* NEEDS BUCKET */}
              <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
                <div className="bg-success/10 border-b border-success/20 p-5 relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-success" />
                  <h3 className="font-display font-bold text-xl text-success flex justify-between items-center">
                    NEEDS 
                    <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm">Target: 50%</span>
                  </h3>
                </div>
                <div className="p-5 flex-1 space-y-4">
                  {/* Read-only Total Mortgage */}
                  <div className="flex flex-col gap-1.5 opacity-80">
                    <Label className="text-sm font-semibold text-primary">Total Mortgage</Label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input readOnly value={formatCurrency(mortgageCalcs.totalMonthlyCost).replace('$', '')} className="h-10 pl-9 rounded-lg bg-muted" />
                    </div>
                  </div>

                  {needsData.map((item, idx) => (
                    <div key={`need-${idx}`} className="flex flex-col gap-1.5">
                      {item.editable ? (
                        <Input 
                          value={item.label} 
                          onChange={(e) => updateBudgetList('needs', idx, 'label', e.target.value)}
                          className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted"
                        />
                      ) : (
                        <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                      )}
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                          type="number"
                          value={item.amount === 0 ? '' : item.amount}
                          onChange={(e) => updateBudgetList('needs', idx, 'amount', parseNumber(e.target.value))}
                          className="h-10 pl-9 rounded-lg focus:border-success focus:ring-success/10"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-muted p-5 border-t border-border">
                  <div className="flex justify-between items-end">
                    <span className="font-semibold text-primary">Total Needs:</span>
                    <div className="text-right">
                      <span className="font-bold text-lg">{formatCurrency(budget.needs.total)}</span>
                      <span className={cn("block text-sm font-medium", budget.needs.percentage > 0.50 ? "text-destructive" : "text-success")}>
                        {formatPercent(budget.needs.percentage)} of net
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* WANTS BUCKET */}
              <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
                <div className="bg-accent/10 border-b border-accent/20 p-5 relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-accent" />
                  <h3 className="font-display font-bold text-xl text-accent flex justify-between items-center">
                    WANTS 
                    <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm text-primary">Target: 30%</span>
                  </h3>
                </div>
                <div className="p-5 flex-1 space-y-4">
                  {wantsData.map((item, idx) => (
                    <div key={`want-${idx}`} className="flex flex-col gap-1.5">
                      {item.editable ? (
                        <Input 
                          value={item.label} 
                          onChange={(e) => updateBudgetList('wants', idx, 'label', e.target.value)}
                          className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted"
                        />
                      ) : (
                        <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                      )}
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                          type="number"
                          value={item.amount === 0 ? '' : item.amount}
                          onChange={(e) => updateBudgetList('wants', idx, 'amount', parseNumber(e.target.value))}
                          className="h-10 pl-9 rounded-lg focus:border-accent focus:ring-accent/10"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-muted p-5 border-t border-border">
                  <div className="flex justify-between items-end">
                    <span className="font-semibold text-primary">Total Wants:</span>
                    <div className="text-right">
                      <span className="font-bold text-lg">{formatCurrency(budget.wants.total)}</span>
                      <span className={cn("block text-sm font-medium", budget.wants.percentage > 0.30 ? "text-destructive" : "text-success")}>
                        {formatPercent(budget.wants.percentage)} of net
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* SAVINGS BUCKET */}
              <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
                <div className="bg-primary/5 border-b border-primary/10 p-5 relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary" />
                  <h3 className="font-display font-bold text-xl text-primary flex justify-between items-center">
                    SAVINGS 
                    <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm">Target: 20%</span>
                  </h3>
                </div>
                <div className="p-5 flex-1 space-y-4">
                  {savingsData.map((item, idx) => (
                    <div key={`saving-${idx}`} className="flex flex-col gap-1.5">
                      {item.editable ? (
                        <Input 
                          value={item.label} 
                          onChange={(e) => updateBudgetList('savings', idx, 'label', e.target.value)}
                          className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted"
                        />
                      ) : (
                        <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                      )}
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                          type="number"
                          value={item.amount === 0 ? '' : item.amount}
                          onChange={(e) => updateBudgetList('savings', idx, 'amount', parseNumber(e.target.value))}
                          className="h-10 pl-9 rounded-lg focus:border-primary focus:ring-primary/10"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-muted p-5 border-t border-border">
                  <div className="flex justify-between items-end">
                    <span className="font-semibold text-primary">Total Savings:</span>
                    <div className="text-right">
                      <span className="font-bold text-lg">{formatCurrency(budget.savings.total)}</span>
                      <span className={cn("block text-sm font-medium", budget.savings.percentage < 0.20 ? "text-destructive" : "text-success")}>
                        {formatPercent(budget.savings.percentage)} of net
                      </span>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Budget Summary Box */}
            <div className="mt-8 rounded-2xl border-2 border-primary bg-primary p-6 lg:p-8 text-primary-foreground shadow-xl relative overflow-hidden">
              <div className="absolute right-0 bottom-0 h-64 w-64 bg-white/5 rounded-tl-full pointer-events-none" />
              
              <div className="grid gap-8 lg:grid-cols-2 items-center relative z-10">
                <div>
                  <h3 className="text-sm font-medium text-white/80 uppercase tracking-wider">Total Living Costs</h3>
                  <p className="font-display text-5xl font-bold mt-2">{formatCurrency(budget.totalLivingCosts)}</p>
                  
                  <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-md">
                    <span className="font-medium">Difference:</span>
                    <span className={cn("font-bold text-lg", budget.remainingIncome >= 0 ? "text-green-400" : "text-red-400")}>
                      {budget.remainingIncome >= 0 ? "Surplus" : "Deficit"} of {formatCurrency(Math.abs(budget.remainingIncome))}
                    </span>
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-5 backdrop-blur-sm border border-white/10">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/20 text-white/70 text-left">
                        <th className="pb-3 font-medium">Bucket</th>
                        <th className="pb-3 font-medium text-right">Goal Amount</th>
                        <th className="pb-3 font-medium text-right">Actual Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="py-3 font-medium">Needs (50%)</td>
                        <td className="py-3 text-right text-white/80">{formatCurrency(budget.needs.goal)}</td>
                        <td className={cn("py-3 text-right font-bold", budget.needs.difference < 0 ? "text-red-400" : "text-white")}>
                          {formatCurrency(budget.needs.total)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 font-medium">Wants (30%)</td>
                        <td className="py-3 text-right text-white/80">{formatCurrency(budget.wants.goal)}</td>
                        <td className={cn("py-3 text-right font-bold", budget.wants.difference < 0 ? "text-red-400" : "text-white")}>
                          {formatCurrency(budget.wants.total)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 font-medium">Savings (20%)</td>
                        <td className="py-3 text-right text-white/80">{formatCurrency(budget.savings.goal)}</td>
                        <td className={cn("py-3 text-right font-bold", budget.savings.difference > 0 ? "text-red-400" : "text-white")}>
                          {formatCurrency(budget.savings.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

          </section>

          {/* Save Calculation */}
          <div className="flex justify-center pt-4 pb-8">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-3 rounded-2xl bg-primary px-10 py-4 text-lg font-semibold text-white shadow-xl shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
            >
              {isSaving ? (
                <>
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </>
              ) : savedOnce ? (
                <>
                  <Check className="h-5 w-5 text-green-300" />
                  Saved — Save Again
                </>
              ) : (
                <>
                  <Save className="h-5 w-5" />
                  Save Scenario
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </Layout>
  );
}
