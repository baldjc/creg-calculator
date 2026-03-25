# Replit Prompt — Home Sale Equity Toggle

Copy everything below the line into Replit's AI agent.

---

```
Add a "Home Sale Equity" toggle to the top of the Mortgage section of the calculator. This lets move-up buyers calculate the net proceeds from selling their current home, which then auto-fills the down payment for their next purchase.

## 1. New Calculation Function

In shared/mortgageCalc.js, add this function:

calculateHomeSaleEquity(salePrice, mortgageBalance, commissionTier1Rate, commissionTier2Rate, legalFees, mortgagePenalty, otherCosts)

Canadian real estate uses a tiered commission structure:
- Tier 1: commissionTier1Rate% on the first $100,000 of sale price
- Tier 2: commissionTier2Rate% on the remainder of the sale price (everything above $100,000)

Calculation:
- grossEquity = salePrice - mortgageBalance
- tier1Amount = Math.min(salePrice, 100000) * (commissionTier1Rate / 100)
- tier2Amount = Math.max(salePrice - 100000, 0) * (commissionTier2Rate / 100)
- commissionTotal = tier1Amount + tier2Amount
- totalSellingCosts = commissionTotal + legalFees + mortgagePenalty + otherCosts
- netProceeds = grossEquity - totalSellingCosts
- Return: { grossEquity, tier1Amount, tier2Amount, commissionTotal, totalSellingCosts, netProceeds }
- If netProceeds is negative, still return it (the user may owe money on the sale)

### Test Cases

Add tests for this function:

Test 1: $650,000 sale, $350,000 mortgage, 7%/3% commission, $2,000 legal, $3,500 penalty, $1,000 other
- Gross equity: $300,000
- Tier 1 (7% of $100,000): $7,000
- Tier 2 (3% of $550,000): $16,500
- Total commission: $23,500
- Total selling costs: $30,000
- Net proceeds: $270,000

Test 2: $400,000 sale, $380,000 mortgage, 7%/3% commission, $2,000 legal, $0 penalty, $0 other
- Gross equity: $20,000
- Tier 1 (7% of $100,000): $7,000
- Tier 2 (3% of $300,000): $9,000
- Total commission: $16,000
- Total selling costs: $18,000
- Net proceeds: $2,000

Test 3: $300,000 sale, $310,000 mortgage, 7%/3% commission, $2,000 legal, $0 penalty, $0 other
- Gross equity: -$10,000
- Total commission: $13,000
- Total selling costs: $15,000
- Net proceeds: -$25,000 (negative — user owes money)

Test 4: $80,000 sale (below $100K threshold), $0 mortgage, 7%/3% commission, $1,500 legal, $0 penalty, $0 other
- Tier 1 (7% of $80,000): $5,600
- Tier 2 (3% of $0): $0
- Total commission: $5,600
- Total selling costs: $7,100
- Net proceeds: $72,900

Run all tests and make sure they pass.

## 2. Calculator UI — Home Sale Equity Section

At the very top of the Mortgage Data Input section (Section 1), before Purchase Price and all other inputs, add:

### Toggle
- A toggle/switch labelled: "I'm selling a home to buy my next one"
- Default: OFF
- Use the same styling as other toggles in the app (like "Add Second Income")

### When toggle is ON — show a collapsible card/panel:

Style the card with a subtle background (#f7f7f7) and a left border accent (#0b64c5 blue) to visually distinguish it from the main calculator inputs.

#### Input Fields (left side of the card):

1. **Estimated Sale Price**
   - Currency input, default $0
   - Placeholder: "What you expect to sell for"

2. **Remaining Mortgage Balance**
   - Currency input, default $0
   - Placeholder: "What you still owe"

3. **Realtor Commission** — TWO tier inputs side by side:
   - Tier 1: percentage input, default 7.00%
     - Label: "on first $100,000"
   - Tier 2: percentage input, default 3.00%
     - Label: "on remainder"
   - Below both inputs, show the calculated breakdown in muted text:
     "Tier 1: $7,000 + Tier 2: $X,XXX = Total Commission: $XX,XXX"
   - Helper text below: "Standard Alberta commission structure — both tiers are editable"

4. **Legal Fees**
   - Currency input, default $2,000
   - Helper text: "Lawyer/notary fees for the sale"

5. **Mortgage Penalty**
   - Currency input, default $0
   - Helper text: "Early payout penalty — check with your lender. Often 3 months' interest or IRD."

6. **Other Selling Costs**
   - Currency input, default $0
   - Helper text: "Staging, moving, minor repairs, etc."

#### Summary Box (right side of the card, or below on mobile):

Display these calculated values, updating in real-time as inputs change:

- **Gross Equity:** $XXX,XXX (sale price − mortgage balance)
  - If negative, show in red (#dc3545)
- **Total Selling Costs:** $XX,XXX
  - Small breakdown below: "Commission $XX,XXX + Legal $X,XXX + Penalty $X,XXX + Other $X,XXX"
- **Net Proceeds (Available for Down Payment):** $XXX,XXX
  - This is the hero number — make it large and bold
  - If positive: show in green (#3c8227)
  - If negative: show in red (#dc3545) with text: "You may owe money on this sale"
  - If zero: show in muted text

### Auto-Fill Behaviour

When the toggle is ON and net proceeds > 0:
1. Auto-fill the Down Payment input field below with the net proceeds value
2. Show a small note under the Down Payment field: "Auto-filled from home sale equity — you can adjust this"
3. If the user manually edits the Down Payment field, break the auto-link and show a small "Reset to sale equity" text button that re-fills it
4. All downstream calculations (CMHC, monthly payment, GDS/TDS, affordability benchmarks, amortization table) update instantly based on the new down payment

When the toggle is turned OFF:
1. Hide the home sale card
2. Reset the Down Payment field back to the default value ($30,000)
3. Clear all home sale inputs (so toggling back on starts fresh)

### Mobile Responsive
- On mobile, stack the inputs and summary box vertically
- Card should be fully collapsible with a smooth animation
- All currency inputs format as Canadian dollars on blur

### Important
- Use the calculateHomeSaleEquity() function from shared/mortgageCalc.js — do NOT duplicate math
- All calculations update in real-time as the user types
- Do NOT add input validation in this phase — that comes later
- The home sale data should be included when saving calculations (store the home sale inputs in the calculation_data JSON so it can be reloaded later)
```
