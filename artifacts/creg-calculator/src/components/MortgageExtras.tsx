import { useState } from 'react';
import { ChevronRight, ChevronDown, DollarSign, Info, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CurrencyInput } from '@/components/CurrencyInput';
import { PercentInput } from '@/components/PercentInput';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/formatters';
import type { BridgeFinancingResult, WalkAwayResult, TotalCashToCloseResult } from '@/lib/mortgageCalc';

// ── Closing Costs Section ─────────────────────────────────────────────────────

interface ClosingCostsSectionProps {
  lawyerFees: number; setLawyerFees: (v: number) => void;
  homeInspection: number; setHomeInspection: (v: number) => void;
  propertyTaxAdj: number; setPropertyTaxAdj: (v: number) => void;
  movingCosts: number; setMovingCosts: (v: number) => void;
  otherCosts: number; setOtherCosts: (v: number) => void;
  totalClosingCosts: number;
}

export function ClosingCostsSection({
  lawyerFees, setLawyerFees,
  homeInspection, setHomeInspection,
  propertyTaxAdj, setPropertyTaxAdj,
  movingCosts, setMovingCosts,
  otherCosts, setOtherCosts,
  totalClosingCosts,
}: ClosingCostsSectionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-[#fafafa] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/60 transition-colors"
      >
        <span className="text-sm font-semibold text-primary">
          Closing Costs: <span className="text-accent">{formatCurrency(totalClosingCosts)}</span>
        </span>
        {expanded
          ? <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          : <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        }
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border">
          <CurrencyInput
            label="Lawyer / Notary Fees"
            value={lawyerFees}
            onChange={setLawyerFees}
            icon={<DollarSign className="h-4 w-4" />}
            helperText="Legal fees for the purchase transaction"
          />
          <CurrencyInput
            label="Home Inspection"
            value={homeInspection}
            onChange={setHomeInspection}
            icon={<DollarSign className="h-4 w-4" />}
            helperText="Pre-purchase home inspection"
          />
          <CurrencyInput
            label="Property Tax Adjustment"
            value={propertyTaxAdj}
            onChange={setPropertyTaxAdj}
            icon={<DollarSign className="h-4 w-4" />}
            helperText="If the seller prepaid property taxes past closing, you reimburse the difference"
          />
          <CurrencyInput
            label="Moving Costs"
            value={movingCosts}
            onChange={setMovingCosts}
            icon={<DollarSign className="h-4 w-4" />}
            helperText="Moving company, storage, etc."
          />
          <CurrencyInput
            label="Other Closing Costs"
            value={otherCosts}
            onChange={setOtherCosts}
            icon={<DollarSign className="h-4 w-4" />}
            helperText="Appraisals, utility hookups, etc."
          />
          <div className="flex justify-between items-center pt-2 border-t border-border">
            <span className="text-sm font-semibold text-primary">Total Closing Costs</span>
            <span className="text-sm font-bold text-primary">{formatCurrency(totalClosingCosts)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Total Cash to Close Bar ───────────────────────────────────────────────────

interface TotalCashToCloseBarProps {
  cashToClose: TotalCashToCloseResult;
  hasBridgeActive: boolean;
}

export function TotalCashToCloseBar({ cashToClose, hasBridgeActive }: TotalCashToCloseBarProps) {
  const { downPayment, totalClosingCosts, totalBridgeCost, totalCashToClose } = cashToClose;

  const breakdown = hasBridgeActive && totalBridgeCost > 0
    ? `Down Payment (${formatCurrency(downPayment)}) + Closing Costs (${formatCurrency(totalClosingCosts)}) + Bridge Financing (${formatCurrency(totalBridgeCost)})`
    : `Down Payment (${formatCurrency(downPayment)}) + Closing Costs (${formatCurrency(totalClosingCosts)})`;

  return (
    <div className="rounded-xl border-2 border-accent bg-accent/5 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-primary">Total Cash to Close</span>
        <span className="font-display text-xl font-bold text-primary">{formatCurrency(totalCashToClose)}</span>
      </div>
      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{breakdown}</p>
    </div>
  );
}

// ── Bridge Financing Section ──────────────────────────────────────────────────

interface BridgeFinancingSectionProps {
  hasBridge: boolean;
  setHasBridge: (v: boolean) => void;
  hasHomeSale: boolean;
  purchaseDate: string; setPurchaseDate: (v: string) => void;
  saleDate: string; setSaleDate: (v: string) => void;
  currentHomeMonthly: number; setCurrentHomeMonthly: (v: number) => void;
  interestRate: number; setInterestRate: (v: number) => void;
  adminFee: number; setAdminFee: (v: number) => void;
  bridgeCalcs: BridgeFinancingResult | null;
  netProceeds: number;
  newHomeMonthly: number;
  idSuffix: string;
}

export function BridgeFinancingSection({
  hasBridge, setHasBridge,
  hasHomeSale,
  purchaseDate, setPurchaseDate,
  saleDate, setSaleDate,
  currentHomeMonthly, setCurrentHomeMonthly,
  interestRate, setInterestRate,
  adminFee, setAdminFee,
  bridgeCalcs,
  netProceeds,
  newHomeMonthly,
  idSuffix,
}: BridgeFinancingSectionProps) {
  const noDates = !purchaseDate || !saleDate;
  const noEquity = netProceeds <= 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center space-x-3">
        <Switch
          id={`hasBridge-${idSuffix}`}
          checked={hasBridge}
          onCheckedChange={setHasBridge}
        />
        <Label htmlFor={`hasBridge-${idSuffix}`} className="cursor-pointer font-medium text-primary">
          My purchase closes before my sale
        </Label>
      </div>

      {hasBridge && !hasHomeSale && (
        <p className="text-sm text-muted-foreground flex items-start gap-1.5 pl-1">
          <Info className="h-4 w-4 mt-0.5 flex-shrink-0 text-accent" />
          Enable "I'm selling a home to buy my next one" above to calculate bridge financing costs.
        </p>
      )}

      {hasBridge && hasHomeSale && (
        <div className="rounded-xl border border-[#0b64c5]/40 border-l-4 border-l-[#0b64c5] bg-[#f7f7f7] p-4 space-y-4">
          <h4 className="font-display font-semibold text-base text-[#0b64c5]">Bridge Financing</h4>

          {noEquity && (
            <p className="text-sm text-[#dc3545] flex items-start gap-1.5">
              <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
              Bridge financing requires positive equity from your sale.
            </p>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Purchase Closing Date</Label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={e => setPurchaseDate(e.target.value)}
                  className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/10"
                />
                <p className="text-xs text-muted-foreground">When your new home closes</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-primary">Sale Closing Date</Label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={e => setSaleDate(e.target.value)}
                  className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/10"
                />
                <p className="text-xs text-muted-foreground">When your current home closes</p>
              </div>
              <CurrencyInput
                label="Monthly Carrying Cost (Current Home)"
                value={currentHomeMonthly}
                onChange={setCurrentHomeMonthly}
                icon={<DollarSign className="h-4 w-4" />}
                helperText="Your current monthly mortgage, property tax, insurance, and condo fees combined"
              />
              <PercentInput
                label="Bridge Interest Rate"
                value={interestRate}
                onChange={setInterestRate}
              />
              <p className="text-xs text-muted-foreground -mt-2">Most lenders charge prime + 2% to 4%. Default assumes prime (4.95%) + 2%.</p>
              <CurrencyInput
                label="Bridge Admin Fee"
                value={adminFee}
                onChange={setAdminFee}
                icon={<DollarSign className="h-4 w-4" />}
                helperText="Lender setup/admin fee"
              />
            </div>

            <div className="space-y-3">
              <div className="rounded-lg bg-white border border-border p-4 space-y-3 text-sm">
                {noDates ? (
                  <p className="text-muted-foreground text-xs text-center py-2">Enter both dates to calculate bridge costs.</p>
                ) : !bridgeCalcs ? (
                  <p className="text-muted-foreground text-xs text-center py-2">Enter both dates to calculate bridge costs.</p>
                ) : !bridgeCalcs.needed ? (
                  <p className="text-sm text-[#3c8227] flex items-start gap-1.5">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    No bridge financing needed — your sale closes first.
                  </p>
                ) : (
                  <>
                    {bridgeCalcs.termDays > 120 && (
                      <p className="text-xs text-[#f59e0b] flex items-start gap-1.5 bg-[#fef3c7] p-2 rounded-lg mb-2">
                        <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                        Most major banks cap bridge loans at 90–120 days. You may need alternative lending — check with your mortgage broker.
                      </p>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Bridge Amount</span>
                      <span className="font-semibold text-primary">{formatCurrency(bridgeCalcs.bridgeAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Bridge Term</span>
                      <span className="font-semibold text-primary">{bridgeCalcs.termDays} days</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Bridge Interest Cost</span>
                      <span className="font-semibold text-primary">{formatCurrency(bridgeCalcs.interestCost)}</span>
                    </div>
                    <div>
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Overlap Carrying Cost</span>
                        <span className="font-semibold text-primary">{formatCurrency(bridgeCalcs.overlapCarryingCost)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 pl-1">
                        Current {formatCurrency(currentHomeMonthly)}/mo + New {formatCurrency(newHomeMonthly)}/mo = {formatCurrency(bridgeCalcs.dailyCarryingCost * 30)}/mo → {formatCurrency(bridgeCalcs.dailyCarryingCost)}/day × {bridgeCalcs.termDays} days
                      </p>
                    </div>
                    <div className="border-t border-border pt-3">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Total Bridge Cost</p>
                      <p className="font-display text-2xl font-bold text-primary">{formatCurrency(bridgeCalcs.totalBridgeCost)}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Interest + Admin + Overlap Carrying</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground italic border-t border-border/50 pt-3">
            Bridge financing costs are estimates — your lender will confirm exact rates, fees, and eligibility. A firm (unconditional) sale agreement is typically required.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Walk Away Card ────────────────────────────────────────────────────────────

interface WalkAwayCardProps {
  walkAway: WalkAwayResult;
  hasBridgeActive: boolean;
}

function Row({ label, value, negative, indent }: { label: string; value: number; negative?: boolean; indent?: boolean }) {
  return (
    <div className={cn("flex justify-between items-center text-sm py-1", indent && "pl-4")}>
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-medium tabular-nums", negative ? "text-primary" : "text-primary")}>
        {negative ? `(${formatCurrency(value)})` : formatCurrency(value)}
      </span>
    </div>
  );
}

export function WalkAwayCard({ walkAway, hasBridgeActive }: WalkAwayCardProps) {
  const isPositive = walkAway.walkAwayNumber > 0;
  const isZero = walkAway.walkAwayNumber === 0;

  const numberColor = isZero
    ? "text-muted-foreground"
    : isPositive
    ? "text-[#3c8227]"
    : "text-[#dc3545]";

  const numberLabel = isZero
    ? "You break even on both transactions"
    : isPositive
    ? "Cash remaining after both transactions"
    : "Additional cash needed to complete both transactions";

  const formattedNumber = isPositive
    ? `+${formatCurrency(walkAway.walkAwayNumber)}`
    : isZero
    ? formatCurrency(0)
    : `−${formatCurrency(Math.abs(walkAway.walkAwayNumber))}`;

  return (
    <div className="rounded-2xl border border-border bg-[#f7f7f7] overflow-hidden shadow-sm">
      <div className="bg-muted border-b border-border px-5 py-3">
        <h3 className="font-display font-bold text-base text-primary uppercase tracking-wide">Walk Away Number</h3>
      </div>
      <div className="px-5 py-4 space-y-1">
        <div className="flex justify-between items-center text-sm py-1 font-semibold">
          <span className="text-primary">Sale Price</span>
          <span className="text-primary tabular-nums">{formatCurrency(walkAway.salePrice)}</span>
        </div>
        <div className="border-t border-border my-1" />
        <Row label="Mortgage Payoff" value={walkAway.mortgageBalance} negative indent />
        <Row label="Selling Costs" value={walkAway.totalSellingCosts} negative indent />
        <Row label="Down Payment (New Home)" value={walkAway.downPayment} negative indent />
        <Row label="Buying Closing Costs" value={walkAway.totalClosingCosts} negative indent />
        {hasBridgeActive && walkAway.totalBridgeCost > 0 && (
          <Row label="Bridge Costs" value={walkAway.totalBridgeCost} negative indent />
        )}
        <div className="border-t border-border my-1" />
        <div className="flex justify-between items-center text-sm py-1">
          <span className="text-muted-foreground font-medium">Total Obligations</span>
          <span className="font-semibold text-primary tabular-nums">({formatCurrency(walkAway.totalObligations)})</span>
        </div>
        <div className="border-t-2 border-primary/20 mt-2 pt-3">
          <div className="flex justify-between items-start gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Walk Away Number</p>
              <p className="text-xs text-muted-foreground mt-0.5">{numberLabel}</p>
            </div>
            <span className={cn("font-display text-2xl font-bold tabular-nums flex-shrink-0", numberColor)}>
              {formattedNumber}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
