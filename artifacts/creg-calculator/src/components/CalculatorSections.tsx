import { DollarSign, CheckCircle2, XCircle, Info, Home as HomeIcon, Calculator, TrendingUp } from 'lucide-react';
import { CurrencyInput } from '@/components/CurrencyInput';
import { PercentInput } from '@/components/PercentInput';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import { ClosingCostsSection, BridgeFinancingSection, TotalCashToCloseBar, WalkAwayCard } from '@/components/MortgageExtras';
import type { CalculatorStateReturn } from '@/hooks/useCalculatorState';

function parseNumber(v: string): number {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

interface Props {
  cs: CalculatorStateReturn;
  actionSlot?: React.ReactNode;
  clientBanner?: React.ReactNode;
  mode?: 'full' | 'mortgage';
}

export function CalculatorSections({ cs, actionSlot, clientBanner, mode = 'full' }: Props) {
  const { state, setters, computed } = cs;
  const { purchasePrice, downPayment, interestRate, amortization, millRate, condoFees,
    insurance, otherDebt, income1, hasIncome2, income2, rentalIncome,
    overrideNet, manualNet, needsData, wantsData, savingsData, heatAllowance,
    hasHomeSale, homeSaleLinked, homeSaleSalePrice, homeSaleMortgageBalance,
    homeSaleTier1, homeSaleTier2, homeSaleLegalFees, homeSalePenalty, homeSaleOtherCosts,
    closingLawyerFees, closingHomeInspection, closingPropertyTaxAdj, closingMovingCosts, closingOtherCosts,
    hasBridge, bridgePurchaseDate, bridgeSaleDate, bridgeCurrentHomeMonthly, bridgeInterestRate, bridgeAdminFee,
  } = state;
  const { setPurchasePrice, setDownPayment, setInterestRate, setAmortization, setMillRate,
    setCondoFees, setInsurance, setOtherDebt, setIncome1, setHasIncome2, setIncome2,
    setRentalIncome, setOverrideNet, setManualNet, updateBudgetList,
    toggleHomeSale, setHomeSaleSalePrice, setHomeSaleMortgageBalance,
    setHomeSaleTier1, setHomeSaleTier2, setHomeSaleLegalFees,
    setHomeSalePenalty, setHomeSaleOtherCosts, resetToSaleEquity,
    setClosingLawyerFees, setClosingHomeInspection, setClosingPropertyTaxAdj, setClosingMovingCosts, setClosingOtherCosts,
    setHasBridge, setBridgePurchaseDate, setBridgeSaleDate, setBridgeCurrentHomeMonthly, setBridgeInterestRate, setBridgeAdminFee,
  } = setters;
  const { netMonthly, grossHousehold, effectiveTaxRate, mortgageCalcs, budget, homeSaleEquity, closingCostsCalc, bridgeCalcs, totalCashToClose, walkAwayCalcs } = computed;
  const hasBridgeActive = hasBridge && hasHomeSale && !!bridgeCalcs && bridgeCalcs.needed;

  // ── Derived validation state ──────────────────────────────────────────────
  const isInsured = mortgageCalcs.downPaymentPercent < 20;
  const maxAmort = isInsured ? 25 : 30;
  const noIncome = grossHousehold === 0 && !state.overrideNet;

  // Purchase price
  const ppError = purchasePrice > 0 && purchasePrice < 10_000
    ? "Minimum purchase price is $10,000."
    : purchasePrice > 1_500_000 && isInsured
    ? "Insured mortgages are limited to $1,500,000. A minimum 20% down payment is required for this purchase price."
    : null;
  const ppWarning = !ppError && purchasePrice > 2_000_000
    ? "Purchase prices above $2,000,000 are unusual — please verify."
    : null;

  // Down payment
  const dpError = downPayment <= 0
    ? "Down payment must be greater than $0."
    : downPayment > purchasePrice
    ? "Down payment cannot exceed the purchase price."
    : downPayment < mortgageCalcs.minDown && purchasePrice >= 10_000
    ? `Minimum down payment for a ${formatCurrency(purchasePrice)} home is ${formatCurrency(mortgageCalcs.minDown)} (${((mortgageCalcs.minDown / purchasePrice) * 100).toFixed(1)}%).`
    : null;

  // Interest rate
  const irError = interestRate < 0.01
    ? "Minimum interest rate is 0.01%."
    : interestRate > 25
    ? "Interest rate cannot exceed 25%."
    : null;
  const irWarning = !irError && interestRate > 15
    ? "Interest rate above 15% is very high. Please verify."
    : null;

  // Amortization (auto-cap enforced via this handler)
  const handleSetAmortization = (val: number) => {
    const whole = Math.floor(Math.max(1, val));
    setAmortization(Math.min(whole, maxAmort));
  };
  const amortNote = isInsured && amortization > 25
    ? "Maximum 25-year amortization for insured mortgages (less than 20% down)."
    : null;

  // Mill rate
  const mrNote = millRate > 0 && millRate < 1
    ? `Did you mean ${(millRate * 1000).toFixed(1)}? Enter the mill rate per $1,000 of assessed value.`
    : null;
  const mrWarning = !mrNote && millRate > 20
    ? "Mill rate above 20 is unusually high. Calgary's current rate is approximately 6.2."
    : null;

  // Condo fees
  const cfWarning = condoFees > 2_000
    ? "Condo fees above $2,000/month are unusually high. Please verify."
    : null;

  // Insurance
  const insWarning = insurance > 10_000
    ? "Homeowner's insurance above $10,000/year is unusually high. Please verify."
    : null;

  // Rental income (max $20K/month = $240K/year)
  const rentalWarning = rentalIncome > 240_000
    ? "Rental income above $20,000/month is unusually high. Please verify."
    : null;

  // Budget overrun
  const budgetOverrun = netMonthly > 0 && budget.totalLivingCosts > netMonthly;

  // ── Mortgage-only mode: render just the mortgage section ──────────────────
  if (mode === 'mortgage') {
    return (
      <div className="space-y-8">
        <section className="scroll-mt-24" id="section-mortgage">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="min-w-0 rounded-2xl border border-border bg-white p-6 shadow-sm lg:col-span-5">
              <div className="space-y-6">

                {/* ── Home Sale Equity Toggle ── */}
                <div className="flex items-center space-x-3">
                  <Switch id="hasHomeSale-m" checked={hasHomeSale} onCheckedChange={toggleHomeSale} />
                  <Label htmlFor="hasHomeSale-m" className="cursor-pointer font-medium text-primary">I'm selling a home to buy my next one</Label>
                </div>

                {/* ── Home Sale Equity Card ── */}
                {hasHomeSale && (
                  <div className="rounded-xl border border-[#0b64c5]/40 border-l-4 border-l-[#0b64c5] bg-[#f7f7f7] p-4 space-y-4">
                    <h4 className="font-display font-semibold text-base text-[#0b64c5]">Home Sale Equity</h4>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="space-y-4">
                        <CurrencyInput label="Estimated Sale Price" value={homeSaleSalePrice} onChange={setHomeSaleSalePrice} icon={<DollarSign className="h-4 w-4" />} />
                        <CurrencyInput label="Remaining Mortgage Balance" value={homeSaleMortgageBalance} onChange={setHomeSaleMortgageBalance} icon={<DollarSign className="h-4 w-4" />} helperText="What you still owe on your current mortgage — used to calculate your net proceeds" />
                        <div>
                          <p className="text-sm font-semibold text-primary mb-1.5">Realtor Commission</p>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <PercentInput label="Tier 1 %" value={homeSaleTier1} onChange={setHomeSaleTier1} />
                              <span className="text-xs text-muted-foreground">on first $100,000</span>
                            </div>
                            <div>
                              <PercentInput label="Tier 2 %" value={homeSaleTier2} onChange={setHomeSaleTier2} />
                              <span className="text-xs text-muted-foreground">on remainder</span>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1.5">
                            Tier 1: {formatCurrency(homeSaleEquity.tier1Amount)} + Tier 2: {formatCurrency(homeSaleEquity.tier2Amount)} = Total: {formatCurrency(homeSaleEquity.commissionTotal)}
                          </p>
                          <p className="text-xs text-muted-foreground">Standard Alberta commission structure — both tiers are editable</p>
                        </div>
                        <CurrencyInput label="Legal Fees" value={homeSaleLegalFees} onChange={setHomeSaleLegalFees} icon={<DollarSign className="h-4 w-4" />} helperText="Lawyer/notary fees for the sale" />
                        <CurrencyInput label="Mortgage Penalty" value={homeSalePenalty} onChange={setHomeSalePenalty} icon={<DollarSign className="h-4 w-4" />} helperText="Early payout penalty — check with your lender. Often 3 months' interest or IRD." />
                        <CurrencyInput label="Other Selling Costs" value={homeSaleOtherCosts} onChange={setHomeSaleOtherCosts} icon={<DollarSign className="h-4 w-4" />} helperText="Staging, moving, minor repairs, etc." />
                      </div>
                      <div className="space-y-3">
                        <div className="rounded-lg bg-white border border-border p-4 space-y-3 text-sm">
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground">Gross Equity</span>
                            <span className={cn("font-semibold", homeSaleEquity.grossEquity < 0 ? "text-[#dc3545]" : "text-primary")}>{formatCurrency(homeSaleEquity.grossEquity)}</span>
                          </div>
                          <div>
                            <div className="flex justify-between items-center">
                              <span className="text-muted-foreground">Total Selling Costs</span>
                              <span className="font-semibold text-primary">− {formatCurrency(homeSaleEquity.totalSellingCosts)}</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 pl-1">
                              Commission {formatCurrency(homeSaleEquity.commissionTotal)} + Legal {formatCurrency(homeSaleLegalFees)} + Penalty {formatCurrency(homeSalePenalty)} + Other {formatCurrency(homeSaleOtherCosts)}
                            </p>
                          </div>
                          <div className="border-t border-border pt-3">
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Net Proceeds</p>
                            <p className={cn("font-display text-2xl font-bold", homeSaleEquity.netProceeds > 0 ? "text-[#3c8227]" : homeSaleEquity.netProceeds < 0 ? "text-[#dc3545]" : "text-muted-foreground")}>
                              {formatCurrency(homeSaleEquity.netProceeds)}
                            </p>
                            {homeSaleEquity.netProceeds < 0 && <p className="text-xs text-[#dc3545] mt-1">You may owe money on this sale</p>}
                            {homeSaleEquity.netProceeds > 0 && homeSaleLinked && <p className="text-xs text-[#3c8227] mt-1 font-medium">↓ Auto-filling your down payment below</p>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <CurrencyInput label="Purchase Price" value={purchasePrice} onChange={setPurchasePrice} icon={<DollarSign className="h-4 w-4" />} />
                  {ppError && <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{ppError}</p>}
                  {ppWarning && <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{ppWarning}</p>}
                </div>
                <div className="space-y-2">
                  <CurrencyInput label="Down Payment" value={downPayment} onChange={setDownPayment} icon={<DollarSign className="h-4 w-4" />} />
                  {hasHomeSale && homeSaleLinked && homeSaleEquity.netProceeds > 0 && (
                    <p className="text-xs text-[#3c8227] font-medium flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Auto-filled from home sale equity — you can adjust this
                    </p>
                  )}
                  {hasHomeSale && !homeSaleLinked && (
                    <button type="button" onClick={resetToSaleEquity} className="text-xs text-[#0b64c5] underline hover:no-underline font-medium">
                      Reset to sale equity
                    </button>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {[5, 10, 15, 20].map(pct => {
                      const dpVal = Math.round(purchasePrice * pct / 100);
                      const isActive = Math.abs(mortgageCalcs.downPaymentPercent - pct) < 0.05;
                      return (
                        <button key={pct} type="button" onClick={() => setDownPayment(dpVal)}
                          className={cn("flex-1 min-w-[60px] rounded-lg border py-1.5 text-xs font-semibold transition-all",
                            isActive ? "border-accent bg-accent text-accent-foreground" : "border-border bg-muted/50 text-muted-foreground hover:border-accent hover:text-accent"
                          )}>{pct}%</button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 justify-between text-sm">
                    <span className={cn("font-medium px-2 py-0.5 rounded", mortgageCalcs.downPaymentPercent < 5 ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent")}>
                      {mortgageCalcs.downPaymentPercent.toFixed(2)}% of purchase price
                    </span>
                    <span className="text-muted-foreground">Min required: {formatCurrency(mortgageCalcs.minDown)}</span>
                  </div>
                  {dpError && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{dpError}</p>}
                  {mortgageCalcs.cmhcError ? (
                    <p className="text-sm text-destructive mt-1 flex items-center gap-1"><XCircle className="h-4 w-4" /> {mortgageCalcs.cmhcError}</p>
                  ) : (
                    <div className="rounded-lg bg-muted p-3 text-sm flex justify-between items-center mt-2 border border-border">
                      <span className="text-muted-foreground">CMHC Insurance:</span>
                      <span className="font-semibold text-primary">{mortgageCalcs.cmhcAmount === 0 ? "None (≥ 20% down)" : formatCurrency(mortgageCalcs.cmhcAmount)}</span>
                    </div>
                  )}
                </div>

                {/* ── Closing Costs ── */}
                <ClosingCostsSection
                  lawyerFees={closingLawyerFees} setLawyerFees={setClosingLawyerFees}
                  homeInspection={closingHomeInspection} setHomeInspection={setClosingHomeInspection}
                  propertyTaxAdj={closingPropertyTaxAdj} setPropertyTaxAdj={setClosingPropertyTaxAdj}
                  movingCosts={closingMovingCosts} setMovingCosts={setClosingMovingCosts}
                  otherCosts={closingOtherCosts} setOtherCosts={setClosingOtherCosts}
                  totalClosingCosts={closingCostsCalc.totalClosingCosts}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <PercentInput label="Interest Rate" value={interestRate} onChange={setInterestRate} />
                    {irError && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{irError}</p>}
                    {irWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{irWarning}</p>}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm font-semibold text-primary">Amortization (Yrs)</Label>
                    <Input type="number" min={1} max={maxAmort} value={amortization} onChange={e => handleSetAmortization(Number(e.target.value))} className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" />
                    {amortNote && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{amortNote}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm font-semibold text-primary">Property Tax Mill Rate</Label>
                    <Input type="number" step="0.1" value={millRate} onChange={e => setMillRate(Number(e.target.value))} className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" />
                    <span className="text-xs text-muted-foreground">Per $1,000 assessed value</span>
                    {mrNote && <p className="flex items-start gap-1.5 text-sm text-[#05c3f9]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{mrNote}</p>}
                    {mrWarning && <p className="flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{mrWarning}</p>}
                  </div>
                  <div>
                    <CurrencyInput label="Condo Fees" value={condoFees} onChange={setCondoFees} icon={<DollarSign className="h-4 w-4" />} />
                    {cfWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{cfWarning}</p>}
                  </div>
                </div>
                <div>
                  <CurrencyInput label="Homeowner's Insurance (Annual)" value={insurance} onChange={setInsurance} helperText="Typical range for Calgary homes: $2,500–$4,000/yr" icon={<DollarSign className="h-4 w-4" />} />
                  {insWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{insWarning}</p>}
                </div>
                <div className="flex flex-col gap-1.5 opacity-70 cursor-not-allowed">
                  <Label className="text-sm font-semibold text-primary">Heat Allowance (Monthly)</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input readOnly value={formatCurrency(heatAllowance)} className="h-12 pl-10 rounded-xl bg-muted" />
                  </div>
                  <span className="text-xs text-muted-foreground">Standard estimate; lenders may vary</span>
                </div>
                <CurrencyInput label="Other Monthly Debt Payments" value={otherDebt} onChange={setOtherDebt} helperText="Car loans, student loans, lines of credit — used for TDS" icon={<DollarSign className="h-4 w-4" />} />

                {/* ── Bridge Financing ── */}
                <BridgeFinancingSection
                  hasBridge={hasBridge} setHasBridge={setHasBridge}
                  hasHomeSale={hasHomeSale}
                  purchaseDate={bridgePurchaseDate} setPurchaseDate={setBridgePurchaseDate}
                  saleDate={bridgeSaleDate} setSaleDate={setBridgeSaleDate}
                  currentHomeMonthly={bridgeCurrentHomeMonthly} setCurrentHomeMonthly={setBridgeCurrentHomeMonthly}
                  interestRate={bridgeInterestRate} setInterestRate={setBridgeInterestRate}
                  adminFee={bridgeAdminFee} setAdminFee={setBridgeAdminFee}
                  bridgeCalcs={bridgeCalcs}
                  netProceeds={homeSaleEquity.netProceeds}
                  newHomeMonthly={mortgageCalcs.totalMonthlyCost}
                  idSuffix="m"
                />
              </div>
            </div>
            <div className="min-w-0 space-y-6 lg:col-span-7">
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
                  <span className="text-sm font-medium text-muted-foreground relative z-10">Mortgage Principal</span>
                  <span className="font-display text-3xl font-bold mt-1 text-primary relative z-10">{formatCurrency(mortgageCalcs.principal)}</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
                <div className="bg-muted px-4 py-4 border-b border-border flex items-center">
                  <h3 className="font-display font-bold text-lg text-primary">Mortgage Breakdown</h3>
                </div>
                <div className="p-4 grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-muted-foreground">Principal + Interest</p><p className="font-bold text-primary text-base mt-0.5">{formatCurrency(mortgageCalcs.monthlyPI)}/mo</p></div>
                  <div><p className="text-muted-foreground">Property Tax</p><p className="font-bold text-primary text-base mt-0.5">{formatCurrency(mortgageCalcs.propertyTax.monthly)}/mo</p></div>
                  <div><p className="text-muted-foreground">Condo Fees</p><p className="font-bold text-primary text-base mt-0.5">{formatCurrency(condoFees)}/mo</p></div>
                  <div><p className="text-muted-foreground">Insurance</p><p className="font-bold text-primary text-base mt-0.5">{formatCurrency(insurance / 12)}/mo</p></div>
                  <div><p className="text-muted-foreground">Heat Allowance</p><p className="font-bold text-primary text-base mt-0.5">{formatCurrency(heatAllowance)}/mo</p></div>
                  <div><p className="text-muted-foreground">CMHC Premium</p><p className="font-bold text-primary text-base mt-0.5">{mortgageCalcs.cmhcAmount > 0 ? formatCurrency(mortgageCalcs.cmhcAmount) : "None"}</p></div>
                </div>
              </div>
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
              {/* Simple mortgage cost summary */}
              <div className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-md">
                <p className="text-xs font-medium text-white/60 uppercase tracking-wider mb-1">Total Monthly Cost</p>
                <p className="font-display text-4xl font-bold">{formatCurrency(mortgageCalcs.totalMonthlyCost)}</p>
                <div className="mt-4 pt-4 border-t border-white/20 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-white/50 text-xs mb-0.5">Principal + Interest</p>
                    <p className="font-semibold">{formatCurrency(mortgageCalcs.monthlyPI)}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs mb-0.5">Property Tax</p>
                    <p className="font-semibold">{formatCurrency(mortgageCalcs.propertyTax.monthly)}</p>
                  </div>
                  {parseNumber(condoFees) > 0 && (
                    <div>
                      <p className="text-white/50 text-xs mb-0.5">Condo Fees</p>
                      <p className="font-semibold">{formatCurrency(parseNumber(condoFees))}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Total Cash to Close + Walk Away ── */}
        <div className="space-y-4">
          <TotalCashToCloseBar cashToClose={totalCashToClose} hasBridgeActive={hasBridgeActive} />
          {hasHomeSale && walkAwayCalcs && (
            <WalkAwayCard walkAway={walkAwayCalcs} hasBridgeActive={hasBridgeActive} />
          )}
        </div>

        {actionSlot && <div className="flex justify-center pt-4 pb-8">{actionSlot}</div>}
        <footer className="text-center text-xs text-muted-foreground pb-8 px-4 leading-relaxed">
          <p>
            This calculator provides estimates for informational purposes only and does not constitute financial, mortgage, legal, or investment advice.
            All figures are approximate and may not reflect current lender rates, fees, or qualifying criteria. Consult a licensed mortgage professional,
            financial advisor, or legal counsel before making any real estate decisions.
          </p>
          <p className="mt-1">© {new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved.</p>
        </footer>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {clientBanner}

      {/* ============================================================== */}
      {/* SECTION 1 (full): INCOME                                       */}
      {/* ============================================================== */}
      <section className="scroll-mt-24" id="section-income">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <DollarSign className="h-5 w-5" />
          </div>
          <h2 className="font-display text-3xl font-bold text-primary">Section 1 of 3 — Income</h2>
        </div>
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm lg:p-10 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-64 h-64 bg-accent/5 rounded-bl-full pointer-events-none" />
          <div className="grid gap-8 lg:grid-cols-2 relative z-10">
            <div className="space-y-6">
              <div className="rounded-xl border border-border bg-muted/30 p-5">
                <CurrencyInput label="Primary Income (Gross Annual)" value={income1} onChange={setIncome1} icon={<DollarSign className="h-4 w-4" />} />
                <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                  <div className="bg-white px-3 py-1.5 rounded-md shadow-sm border border-border">
                    Monthly: <span className="font-semibold text-primary">{formatCurrency(income1 / 12)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Switch id="hasIncome2" checked={hasIncome2} onCheckedChange={setHasIncome2} />
                <Label htmlFor="hasIncome2" className="cursor-pointer font-medium text-primary">Add Co-Applicant Income</Label>
              </div>
              {hasIncome2 && (
                <div className="rounded-xl border border-border bg-muted/30 p-5">
                  <CurrencyInput label="Co-Applicant Income (Gross Annual)" value={income2} onChange={setIncome2} icon={<DollarSign className="h-4 w-4" />} />
                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                    <div className="bg-white px-3 py-1.5 rounded-md shadow-sm border border-border">
                      Monthly: <span className="font-semibold text-primary">{formatCurrency(income2 / 12)}</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="pt-4 border-t border-border">
                <CurrencyInput label="Rental Income (Annual)" value={rentalIncome} onChange={setRentalIncome} icon={<DollarSign className="h-4 w-4" />} />
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Monthly: {formatCurrency(rentalIncome / 12)}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2 flex items-start gap-1.5">
                  <Info className="h-4 w-4 flex-shrink-0" />
                  50% used for mortgage qualification. Some lenders may use up to 80%.
                </p>
                {rentalWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{rentalWarning}</p>}
              </div>
            </div>
            <div className="space-y-6 lg:border-l lg:border-border lg:pl-8">
              <div className="space-y-4">
                <h3 className="font-display text-xl font-bold text-primary">Income Summary</h3>
                <div className="rounded-xl bg-primary text-primary-foreground p-6 shadow-lg">
                  <p className="text-sm font-medium text-white/80">Net Monthly Household Income</p>
                  <p className="font-display text-4xl font-bold mt-1">{formatCurrency(netMonthly)}</p>
                  <div className="mt-4 flex items-center gap-4 text-sm">
                    <div className="bg-white/10 px-3 py-1.5 rounded-md">Est. Taxes: {formatPercent(effectiveTaxRate)}</div>
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/50 p-5">
                  <div className="flex items-center space-x-3 mb-4">
                    <Switch id="overrideNet" checked={overrideNet} onCheckedChange={setOverrideNet} />
                    <Label htmlFor="overrideNet" className="cursor-pointer font-medium text-primary">I know my exact net income</Label>
                  </div>
                  {overrideNet && (
                    <CurrencyInput label="Manual Net Monthly Income" value={manualNet} onChange={setManualNet} icon={<DollarSign className="h-4 w-4" />} />
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Tax tables last updated: 2025 tax year</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* SECTION 2 (full): BUDGET                                       */}
      {/* ============================================================== */}
      <section className="scroll-mt-24" id="section-budget">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
            <Calculator className="h-5 w-5" />
          </div>
          <h2 className="font-display text-3xl font-bold text-primary">Section 2 of 3 — Budget</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* NEEDS BUCKET */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
            <div className="bg-success/10 border-b border-success/20 p-5 relative overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-success" />
              <h3 className="font-display font-bold text-xl text-success flex justify-between items-center">
                NEEDS <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm">Target: 50%</span>
              </h3>
            </div>
            <div className="p-5 flex-1 space-y-4">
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
                    <Input value={item.label} onChange={(e) => updateBudgetList('needs', idx, 'label', e.target.value)} className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted" />
                  ) : (
                    <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                  )}
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input type="number" value={item.amount === 0 ? '' : item.amount} onChange={(e) => updateBudgetList('needs', idx, 'amount', parseNumber(e.target.value))} className="h-10 pl-9 rounded-lg focus:border-success focus:ring-success/10" />
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-muted p-5 border-t border-border">
              <div className="flex justify-between items-end">
                <span className="font-semibold text-primary">Total Needs:</span>
                <div className="text-right">
                  <span className="font-bold text-lg">{formatCurrency(budget.needs.total)}</span>
                  <span className={cn("block text-sm font-medium", budget.needs.percentage > 0.50 ? "text-destructive" : "text-success")}>{formatPercent(budget.needs.percentage)} of net</span>
                </div>
              </div>
            </div>
          </div>
          {/* WANTS BUCKET */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
            <div className="bg-accent/10 border-b border-accent/20 p-5 relative overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-accent" />
              <h3 className="font-display font-bold text-xl text-accent flex justify-between items-center">
                WANTS <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm text-primary">Target: 30%</span>
              </h3>
            </div>
            <div className="p-5 flex-1 space-y-4">
              {wantsData.map((item, idx) => (
                <div key={`want-${idx}`} className="flex flex-col gap-1.5">
                  {item.editable ? (
                    <Input value={item.label} onChange={(e) => updateBudgetList('wants', idx, 'label', e.target.value)} className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted" />
                  ) : (
                    <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                  )}
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input type="number" value={item.amount === 0 ? '' : item.amount} onChange={(e) => updateBudgetList('wants', idx, 'amount', parseNumber(e.target.value))} className="h-10 pl-9 rounded-lg focus:border-accent focus:ring-accent/10" />
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-muted p-5 border-t border-border">
              <div className="flex justify-between items-end">
                <span className="font-semibold text-primary">Total Wants:</span>
                <div className="text-right">
                  <span className="font-bold text-lg">{formatCurrency(budget.wants.total)}</span>
                  <span className={cn("block text-sm font-medium", budget.wants.percentage > 0.30 ? "text-destructive" : "text-success")}>{formatPercent(budget.wants.percentage)} of net</span>
                </div>
              </div>
            </div>
          </div>
          {/* SAVINGS BUCKET */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden flex flex-col">
            <div className="bg-primary/5 border-b border-primary/10 p-5 relative overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary" />
              <h3 className="font-display font-bold text-xl text-primary flex justify-between items-center">
                SAVINGS <span className="text-sm font-medium bg-white px-2 py-0.5 rounded shadow-sm">Target: 20%</span>
              </h3>
            </div>
            <div className="p-5 flex-1 space-y-4">
              {savingsData.map((item, idx) => (
                <div key={`saving-${idx}`} className="flex flex-col gap-1.5">
                  {item.editable ? (
                    <Input value={item.label} onChange={(e) => updateBudgetList('savings', idx, 'label', e.target.value)} className="h-6 px-1 py-0 text-sm font-semibold border-none shadow-none text-primary focus-visible:ring-1 bg-transparent hover:bg-muted" />
                  ) : (
                    <Label className="text-sm font-semibold text-primary">{item.label}</Label>
                  )}
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input type="number" value={item.amount === 0 ? '' : item.amount} onChange={(e) => updateBudgetList('savings', idx, 'amount', parseNumber(e.target.value))} className="h-10 pl-9 rounded-lg focus:border-primary focus:ring-primary/10" />
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-muted p-5 border-t border-border">
              <div className="flex justify-between items-end">
                <span className="font-semibold text-primary">Total Savings:</span>
                <div className="text-right">
                  <span className="font-bold text-lg">{formatCurrency(budget.savings.total)}</span>
                  <span className={cn("block text-sm font-medium", budget.savings.percentage < 0.20 ? "text-destructive" : "text-success")}>{formatPercent(budget.savings.percentage)} of net</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        {budgetOverrun && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#dc3545]/30 bg-[#dc3545]/5 px-5 py-4">
            <XCircle className="h-5 w-5 flex-shrink-0 text-[#dc3545] mt-0.5" />
            <div>
              <p className="font-semibold text-[#dc3545]">Total living costs exceed net income</p>
              <p className="mt-0.5 text-sm text-[#dc3545]/80">
                Your budget adds up to {formatCurrency(budget.totalLivingCosts)}/mo against {formatCurrency(netMonthly)}/mo net income — a deficit of {formatCurrency(budget.totalLivingCosts - netMonthly)}/mo. Consider reducing expenses or increasing income.
              </p>
            </div>
          </div>
        )}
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
                    <td className={cn("py-3 text-right font-bold", budget.needs.difference < 0 ? "text-red-400" : "text-white")}>{formatCurrency(budget.needs.total)}</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium">Wants (30%)</td>
                    <td className="py-3 text-right text-white/80">{formatCurrency(budget.wants.goal)}</td>
                    <td className={cn("py-3 text-right font-bold", budget.wants.difference < 0 ? "text-red-400" : "text-white")}>{formatCurrency(budget.wants.total)}</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium">Savings (20%)</td>
                    <td className="py-3 text-right text-white/80">{formatCurrency(budget.savings.goal)}</td>
                    <td className={cn("py-3 text-right font-bold", budget.savings.difference > 0 ? "text-red-400" : "text-white")}>{formatCurrency(budget.savings.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* SECTION 3 (full): MORTGAGE DATA INPUT                          */}
      {/* ============================================================== */}
      <section className="scroll-mt-24" id="section-mortgage">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <HomeIcon className="h-5 w-5" />
          </div>
          <h2 className="font-display text-3xl font-bold text-primary">Section 3 of 3 — Mortgage</h2>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Inputs */}
          <div className="min-w-0 rounded-2xl border border-border bg-white p-6 shadow-sm lg:col-span-5">
            <div className="space-y-6">

              {/* ── Home Sale Equity Toggle ── */}
              <div className="flex items-center space-x-3">
                <Switch id="hasHomeSale-f" checked={hasHomeSale} onCheckedChange={toggleHomeSale} />
                <Label htmlFor="hasHomeSale-f" className="cursor-pointer font-medium text-primary">I'm selling a home to buy my next one</Label>
              </div>

              {/* ── Home Sale Equity Card ── */}
              {hasHomeSale && (
                <div className="rounded-xl border border-[#0b64c5]/40 border-l-4 border-l-[#0b64c5] bg-[#f7f7f7] p-4 space-y-4">
                  <h4 className="font-display font-semibold text-base text-[#0b64c5]">Home Sale Equity</h4>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-4">
                      <CurrencyInput label="Estimated Sale Price" value={homeSaleSalePrice} onChange={setHomeSaleSalePrice} icon={<DollarSign className="h-4 w-4" />} />
                      <CurrencyInput label="Remaining Mortgage Balance" value={homeSaleMortgageBalance} onChange={setHomeSaleMortgageBalance} icon={<DollarSign className="h-4 w-4" />} helperText="What you still owe on your current mortgage — used to calculate your net proceeds" />
                      <div>
                        <p className="text-sm font-semibold text-primary mb-1.5">Realtor Commission</p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <PercentInput label="Tier 1 %" value={homeSaleTier1} onChange={setHomeSaleTier1} />
                            <span className="text-xs text-muted-foreground">on first $100,000</span>
                          </div>
                          <div>
                            <PercentInput label="Tier 2 %" value={homeSaleTier2} onChange={setHomeSaleTier2} />
                            <span className="text-xs text-muted-foreground">on remainder</span>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5">
                          Tier 1: {formatCurrency(homeSaleEquity.tier1Amount)} + Tier 2: {formatCurrency(homeSaleEquity.tier2Amount)} = Total: {formatCurrency(homeSaleEquity.commissionTotal)}
                        </p>
                        <p className="text-xs text-muted-foreground">Standard Alberta commission structure — both tiers are editable</p>
                      </div>
                      <CurrencyInput label="Legal Fees" value={homeSaleLegalFees} onChange={setHomeSaleLegalFees} icon={<DollarSign className="h-4 w-4" />} helperText="Lawyer/notary fees for the sale" />
                      <CurrencyInput label="Mortgage Penalty" value={homeSalePenalty} onChange={setHomeSalePenalty} icon={<DollarSign className="h-4 w-4" />} helperText="Early payout penalty — check with your lender. Often 3 months' interest or IRD." />
                      <CurrencyInput label="Other Selling Costs" value={homeSaleOtherCosts} onChange={setHomeSaleOtherCosts} icon={<DollarSign className="h-4 w-4" />} helperText="Staging, moving, minor repairs, etc." />
                    </div>
                    <div className="space-y-3">
                      <div className="rounded-lg bg-white border border-border p-4 space-y-3 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Gross Equity</span>
                          <span className={cn("font-semibold", homeSaleEquity.grossEquity < 0 ? "text-[#dc3545]" : "text-primary")}>{formatCurrency(homeSaleEquity.grossEquity)}</span>
                        </div>
                        <div>
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground">Total Selling Costs</span>
                            <span className="font-semibold text-primary">− {formatCurrency(homeSaleEquity.totalSellingCosts)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 pl-1">
                            Commission {formatCurrency(homeSaleEquity.commissionTotal)} + Legal {formatCurrency(homeSaleLegalFees)} + Penalty {formatCurrency(homeSalePenalty)} + Other {formatCurrency(homeSaleOtherCosts)}
                          </p>
                        </div>
                        <div className="border-t border-border pt-3">
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Net Proceeds</p>
                          <p className={cn("font-display text-2xl font-bold", homeSaleEquity.netProceeds > 0 ? "text-[#3c8227]" : homeSaleEquity.netProceeds < 0 ? "text-[#dc3545]" : "text-muted-foreground")}>
                            {formatCurrency(homeSaleEquity.netProceeds)}
                          </p>
                          {homeSaleEquity.netProceeds < 0 && <p className="text-xs text-[#dc3545] mt-1">You may owe money on this sale</p>}
                          {homeSaleEquity.netProceeds > 0 && homeSaleLinked && <p className="text-xs text-[#3c8227] mt-1 font-medium">↓ Auto-filling your down payment below</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <CurrencyInput label="Purchase Price" value={purchasePrice} onChange={setPurchasePrice} icon={<DollarSign className="h-4 w-4" />} />
                {ppError && <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{ppError}</p>}
                {ppWarning && <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{ppWarning}</p>}
              </div>

              <div className="space-y-2">
                <CurrencyInput label="Down Payment" value={downPayment} onChange={setDownPayment} icon={<DollarSign className="h-4 w-4" />} />
                {hasHomeSale && homeSaleLinked && homeSaleEquity.netProceeds > 0 && (
                  <p className="text-xs text-[#3c8227] font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Auto-filled from home sale equity — you can adjust this
                  </p>
                )}
                {hasHomeSale && !homeSaleLinked && (
                  <button type="button" onClick={resetToSaleEquity} className="text-xs text-[#0b64c5] underline hover:no-underline font-medium">
                    Reset to sale equity
                  </button>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20].map(pct => {
                    const dpVal = Math.round(purchasePrice * pct / 100);
                    const isActive = Math.abs(mortgageCalcs.downPaymentPercent - pct) < 0.05;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDownPayment(dpVal)}
                        className={cn(
                          "flex-1 min-w-[60px] rounded-lg border py-1.5 text-xs font-semibold transition-all",
                          isActive
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border bg-muted/50 text-muted-foreground hover:border-accent hover:text-accent"
                        )}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1 justify-between text-sm">
                  <span className={cn("font-medium px-2 py-0.5 rounded",
                    mortgageCalcs.downPaymentPercent < 5 ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"
                  )}>
                    {mortgageCalcs.downPaymentPercent.toFixed(2)}% of purchase price
                  </span>
                  <span className="text-muted-foreground">Min required: {formatCurrency(mortgageCalcs.minDown)}</span>
                </div>
                {dpError && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{dpError}</p>}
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

              {/* ── Closing Costs ── */}
              <ClosingCostsSection
                lawyerFees={closingLawyerFees} setLawyerFees={setClosingLawyerFees}
                homeInspection={closingHomeInspection} setHomeInspection={setClosingHomeInspection}
                propertyTaxAdj={closingPropertyTaxAdj} setPropertyTaxAdj={setClosingPropertyTaxAdj}
                movingCosts={closingMovingCosts} setMovingCosts={setClosingMovingCosts}
                otherCosts={closingOtherCosts} setOtherCosts={setClosingOtherCosts}
                totalClosingCosts={closingCostsCalc.totalClosingCosts}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <PercentInput label="Interest Rate" value={interestRate} onChange={setInterestRate} />
                  {irError && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#dc3545]"><XCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />{irError}</p>}
                  {irWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{irWarning}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm font-semibold text-primary">Amortization (Yrs)</Label>
                  <Input type="number" min={1} max={maxAmort} value={amortization} onChange={e => handleSetAmortization(Number(e.target.value))} className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" />
                  {amortNote && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{amortNote}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm font-semibold text-primary">Property Tax Mill Rate</Label>
                  <Input type="number" step="0.1" value={millRate} onChange={e => setMillRate(Number(e.target.value))} className="h-12 rounded-xl focus:border-accent focus:ring-accent/10" />
                  <span className="text-xs text-muted-foreground">Per $1,000 assessed value</span>
                  {mrNote && <p className="flex items-start gap-1.5 text-sm text-[#05c3f9]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{mrNote}</p>}
                  {mrWarning && <p className="flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{mrWarning}</p>}
                </div>
                <div>
                  <CurrencyInput label="Condo Fees" value={condoFees} onChange={setCondoFees} icon={<DollarSign className="h-4 w-4" />} />
                  {cfWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{cfWarning}</p>}
                </div>
              </div>

              <div>
                <CurrencyInput label="Homeowner's Insurance (Annual)" value={insurance} onChange={setInsurance} helperText="Typical range for Calgary homes: $2,500–$4,000/yr" icon={<DollarSign className="h-4 w-4" />} />
                {insWarning && <p className="mt-1 flex items-start gap-1.5 text-sm text-[#f59e0b]"><Info className="h-4 w-4 mt-0.5 flex-shrink-0" />{insWarning}</p>}
              </div>

              <div className="flex flex-col gap-1.5 opacity-70 cursor-not-allowed">
                <Label className="text-sm font-semibold text-primary">Heat Allowance (Monthly)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input readOnly value={formatCurrency(heatAllowance)} className="h-12 pl-10 rounded-xl bg-muted" />
                </div>
                <span className="text-xs text-muted-foreground">Standard estimate; lenders may vary</span>
              </div>

              <CurrencyInput label="Other Monthly Debt Payments" value={otherDebt} onChange={setOtherDebt} helperText="Car loans, student loans, lines of credit — used for TDS" icon={<DollarSign className="h-4 w-4" />} />

              {/* ── Bridge Financing ── */}
              <BridgeFinancingSection
                hasBridge={hasBridge} setHasBridge={setHasBridge}
                hasHomeSale={hasHomeSale}
                purchaseDate={bridgePurchaseDate} setPurchaseDate={setBridgePurchaseDate}
                saleDate={bridgeSaleDate} setSaleDate={setBridgeSaleDate}
                currentHomeMonthly={bridgeCurrentHomeMonthly} setCurrentHomeMonthly={setBridgeCurrentHomeMonthly}
                interestRate={bridgeInterestRate} setInterestRate={setBridgeInterestRate}
                adminFee={bridgeAdminFee} setAdminFee={setBridgeAdminFee}
                bridgeCalcs={bridgeCalcs}
                netProceeds={homeSaleEquity.netProceeds}
                newHomeMonthly={mortgageCalcs.totalMonthlyCost}
                idSuffix="f"
              />
            </div>
          </div>

          {/* Right: Results */}
          <div className="min-w-0 space-y-6 lg:col-span-7">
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
              <div className="bg-muted px-4 py-4 border-b border-border flex items-center">
                <h3 className="font-display font-bold text-lg text-primary">Mortgage Rules (Gross)</h3>
              </div>
              <div className="p-4 space-y-5">
                <div>
                  <div className="flex flex-wrap justify-between items-start gap-1 mb-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-primary">GDS — Target: 39%</p>
                      <p className="text-sm text-muted-foreground mt-0.5">Housing costs vs. Gross Income</p>
                    </div>
                    <p className="font-bold text-lg shrink-0">{noIncome ? "N/A" : formatPercent(mortgageCalcs.gds * 100)}</p>
                  </div>
                  {noIncome ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Info className="h-4 w-4" />Enter income in Section 1 to see qualification ratios.</p>
                  ) : (
                    <>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                        <div className={cn("h-full transition-all duration-500", mortgageCalcs.gds > 0.39 ? "bg-destructive" : "bg-success")} style={{ width: `${Math.min(mortgageCalcs.gds * 100, 100)}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-1 text-sm">
                        <span className="text-muted-foreground">Max Allowed: {formatCurrency(mortgageCalcs.maxGdsAmount)}</span>
                        {mortgageCalcs.gds > 0.39 ? (
                          <span className="text-destructive font-medium flex items-center gap-1"><XCircle className="h-3.5 w-3.5" /> Over by: {formatCurrency(mortgageCalcs.gdsNumerator - mortgageCalcs.maxGdsAmount)}</span>
                        ) : (
                          <span className="text-success font-medium flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Under by: {formatCurrency(mortgageCalcs.maxGdsAmount - mortgageCalcs.gdsNumerator)}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap justify-between items-start gap-1 mb-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-primary">TDS — Target: 44%</p>
                      <p className="text-sm text-muted-foreground mt-0.5">All debts vs. Gross Income</p>
                    </div>
                    <p className="font-bold text-lg shrink-0">{noIncome ? "N/A" : formatPercent(mortgageCalcs.tds * 100)}</p>
                  </div>
                  {!noIncome && (
                    <>
                      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                        <div className={cn("h-full transition-all duration-500", mortgageCalcs.tds > 0.44 ? "bg-destructive" : "bg-success")} style={{ width: `${Math.min(mortgageCalcs.tds * 100, 100)}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-1 text-sm">
                        <span className="text-muted-foreground">Max Allowed: {formatCurrency(mortgageCalcs.maxTdsAmount)}</span>
                        {mortgageCalcs.tds > 0.44 ? (
                          <span className="text-destructive font-medium flex items-center gap-1"><XCircle className="h-3.5 w-3.5" /> Over by: {formatCurrency(mortgageCalcs.tdsNumerator - mortgageCalcs.maxTdsAmount)}</span>
                        ) : (
                          <span className="text-success font-medium flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Under by: {formatCurrency(mortgageCalcs.maxTdsAmount - mortgageCalcs.tdsNumerator)}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Affordability Benchmarks */}
            <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
              <div className="bg-accent/5 px-4 py-4 border-b border-accent/10">
                <h3 className="font-display font-bold text-lg text-accent flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" /> Affordability Benchmarks (Net)
                </h3>
              </div>
              <div className="p-0 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted text-muted-foreground text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Benchmark</th>
                      <th className="px-4 py-3">Budget Limit</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mortgageCalcs.affordability.map((b, i) => (
                      <tr key={i} className="hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3 font-medium text-primary">{b.label} <span className="text-muted-foreground font-normal ml-1">({b.percentage * 100}%)</span></td>
                        <td className="px-4 py-3 font-medium whitespace-nowrap">{formatCurrency(b.benchmarkAmount)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {b.amountToReach < 0 ? (
                            <span className="text-destructive font-medium bg-destructive/10 px-2 py-1 rounded">Over by {formatCurrency(Math.abs(b.amountToReach))}</span>
                          ) : (
                            <span className="text-success font-medium bg-success/10 px-2 py-1 rounded">Under by {formatCurrency(b.amountToReach)}</span>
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

            {/* Mortgage Summary Card */}
            {(() => {
              const housingRemaining = netMonthly - mortgageCalcs.totalMonthlyCost;
              const gdsOk = mortgageCalcs.gds < 0.39;
              const tdsOk = mortgageCalcs.tds < 0.44;
              return (
                <div className="mt-2 rounded-2xl border-2 border-primary bg-primary p-6 lg:p-8 text-primary-foreground shadow-xl relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 h-64 w-64 bg-white/5 rounded-tl-full pointer-events-none" />
                  <div className="grid gap-8 lg:grid-cols-2 items-center relative z-10">
                    <div>
                      <h3 className="text-sm font-medium text-white/80 uppercase tracking-wider">Total Monthly Housing Cost</h3>
                      <p className="font-display text-5xl font-bold mt-2">{formatCurrency(mortgageCalcs.totalMonthlyCost)}</p>
                      <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-md">
                        <span className="font-medium">After-housing income:</span>
                        <span className={cn("font-bold text-lg", housingRemaining >= 0 ? "text-green-400" : "text-red-400")}>
                          {housingRemaining >= 0 ? "Surplus" : "Deficit"} of {formatCurrency(Math.abs(housingRemaining))}
                        </span>
                      </div>
                    </div>
                    <div className="bg-white/5 rounded-xl p-5 backdrop-blur-sm border border-white/10">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-white/20 text-white/70 text-left">
                            <th className="pb-3 font-medium">Ratio</th>
                            <th className="pb-3 font-medium text-right">Actual</th>
                            <th className="pb-3 font-medium text-right">Limit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          <tr>
                            <td className="py-3 font-medium">GDS</td>
                            <td className={cn("py-3 text-right font-bold", gdsOk ? "text-white" : "text-red-400")}>
                              {(mortgageCalcs.gds * 100).toFixed(1)}%
                            </td>
                            <td className="py-3 text-right text-white/70">39%</td>
                          </tr>
                          <tr>
                            <td className="py-3 font-medium">TDS</td>
                            <td className={cn("py-3 text-right font-bold", tdsOk ? "text-white" : "text-red-400")}>
                              {(mortgageCalcs.tds * 100).toFixed(1)}%
                            </td>
                            <td className="py-3 text-right text-white/70">44%</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* ── Total Cash to Close + Walk Away ── */}
      <div className="space-y-4">
        <TotalCashToCloseBar cashToClose={totalCashToClose} hasBridgeActive={hasBridgeActive} />
        {hasHomeSale && walkAwayCalcs && (
          <WalkAwayCard walkAway={walkAwayCalcs} hasBridgeActive={hasBridgeActive} />
        )}
      </div>

      {/* Action Slot */}
      {actionSlot && (
        <div className="flex justify-center pt-4 pb-8">
          {actionSlot}
        </div>
      )}
      <footer className="text-center text-xs text-muted-foreground pb-8 px-4 leading-relaxed">
        <p>
          This calculator provides estimates for informational purposes only and does not constitute financial, mortgage, legal, or investment advice.
          All figures are approximate and may not reflect current lender rates, fees, or qualifying criteria. Consult a licensed mortgage professional,
          financial advisor, or legal counsel before making any real estate decisions.
        </p>
        <p className="mt-1">© {new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved.</p>
      </footer>
    </div>
  );
}
