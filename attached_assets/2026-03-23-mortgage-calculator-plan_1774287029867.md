# CREG Affordability Calculator — Implementation Plan

> **Build platform:** Replit AI Agent
> **Spec:** `2026-03-23-mortgage-calculator-design.md` (same folder)

**Goal:** Build a branded affordability calculator web app for Chamberlain Real Estate Group that serves as both a lead magnet and a field tool for agents.

**Architecture:** React frontend with Node.js/Express backend, PostgreSQL database, Follow Up Boss API integration, email-based authentication via SendGrid.

**Tech Stack:** React, Node.js, Express, PostgreSQL, SendGrid, Follow Up Boss API

---

## Build Phases

This project is broken into 8 phases. Each phase is a self-contained Replit prompt that builds on the previous phase. **Run them in order.** After each phase, test that everything works before moving to the next.

---

## Phase 1: Project Setup & Calculator Math Engine

**What this builds:** The core calculation logic — mortgage, tax, and budget math — with no UI yet. Just pure functions that can be tested.

**What to verify after:** Run the test suite and confirm all calculations match the expected outputs listed in the prompt.

---

## Phase 2: Landing Page & Branding

**What this builds:** The public-facing landing page with CREG branding, signup form, and the calculator UI (mortgage, income, budget sections). No auth or backend yet — just the frontend with client-side calculations.

**What to verify after:** The calculator works in the browser with correct Canadian mortgage math, proper branding, and responsive layout on mobile.

---

## Phase 3: Database & Authentication

**What this builds:** PostgreSQL database, email verification system via SendGrid, session management. Team vs lead login flows.

**What to verify after:** You can sign up with an email, receive a verification code, log in, and stay logged in. Team emails (@chamberlaingroup.ca) get persistent sessions.

---

## Phase 4: Follow Up Boss Integration

**What this builds:** FUB API integration — creating/updating contacts, pushing notes, sending agent alerts, searching contacts.

**What to verify after:** New signups appear in FUB with correct tags/source/assignment. Existing leads get tags added without changing their assigned agent. Agent alert emails fire.

---

## Phase 5: Team Dashboard

**What this builds:** The agent dashboard — client selector, calculation history, save/email to FUB, admin view.

**What to verify after:** Agents can select clients, run calculations, save notes to FUB, and see their own client history. Admins see all clients.

---

## Phase 6: Auto-Save & Email Summaries

**What this builds:** Auto-saving lead calculations as FUB notes, branded email summaries that agents can send to clients.

**What to verify after:** Every calculation a lead saves appears as a note on their FUB contact. Agents can send a branded email summary to a client.

---

## Phase 7: Polish & Edge Cases

**What this builds:** Input validation, error handling, loading states, CMHC purchase price caps, amortization limits for insured mortgages, min down payment enforcement.

**What to verify after:** All edge cases handled gracefully — invalid inputs show helpful messages, CMHC rules enforced, stress test rate used correctly in qualification.

---

## Phase 8: Custom Domain & Deployment

**What this builds:** Production deployment on Replit with custom domain setup.

**What to verify after:** Site is live at calculator.chamberlaingroup.ca, all features work in production.

---

# Replit Prompts

Copy and paste each prompt into Replit's AI agent, one at a time, in order.

---

## PROMPT 1: Project Setup & Calculator Math Engine

```
Create a new web app with React frontend and Node.js/Express backend using PostgreSQL.

IMPORTANT: Do not add any input validation in this phase — that comes in Phase 7.

FIRST, create the core calculation engine as pure JavaScript functions. Place these in a `shared/` folder at the project root (e.g., `shared/mortgageCalc.js`, `shared/taxCalc.js`, `shared/budgetCalc.js`). Both the React frontend and Express backend should import from this shared folder. Configure your bundler/build to allow this shared import path.

These are Canadian mortgage calculations — accuracy is critical.

### File: shared/mortgageCalc.js

Create these functions:

1. calculateCMHC(purchasePrice, downPayment)
   - If down payment >= 20% of purchase price: return 0
   - If purchase price > $1,500,000 and down payment < 20%: return error (not eligible)
   - 5.00–9.99% down: 4.00% of principal (purchase price - down payment)
   - 10.00–14.99% down: 3.10% of principal
   - 15.00–19.99% down: 2.80% of principal
   - CMHC premium is added to the mortgage principal

2. calculateMinDownPayment(purchasePrice)
   - Purchase price <= $500,000: 5% of purchase price
   - $500,001–$999,999: 5% of first $500K + 10% of remainder
   - $1,000,000–$1,499,999: 5% of first $500K + 10% of remainder
   - >= $1,500,000: 20% of purchase price

3. calculateMonthlyPayment(principal, annualRate, amortizationYears)
   - CANADIAN semi-annual compounding (NOT monthly like US mortgages):
     - semiAnnualRate = (1 + annualRate / 2)
     - monthlyRate = Math.pow(semiAnnualRate, 1/6) - 1
     - months = amortizationYears * 12
     - payment = principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months))
   - Return monthly P+I payment

4. calculateTotalMonthlyCost(monthlyPI, monthlyPropertyTax, condoFees, annualInsurance)
   - Return: monthlyPI + monthlyPropertyTax + condoFees + (annualInsurance / 12)

5. calculatePropertyTax(purchasePrice, millRate)
   - Annual = purchasePrice * (millRate / 1000)
   - Return { annual, monthly: annual / 12 }

6. calculateStressTestRate(contractRate)
   - Return the HIGHER of: contractRate + 0.02 OR 0.0525

7. calculateGDS(stressTestedPI, monthlyPropertyTax, condoFees, heatAllowance, grossMonthlyIncome, rentalIncome)
   - numerator = stressTestedPI + monthlyPropertyTax + (condoFees * 0.5) + heatAllowance
   - denominator = grossMonthlyIncome + (rentalIncome * 0.5)
   - Return ratio as decimal

8. calculateTDS(gdsNumerator, otherDebtPayments, grossMonthlyIncome, rentalIncome)
   - numerator = gdsNumerator + otherDebtPayments
   - denominator = grossMonthlyIncome + (rentalIncome * 0.5)
   - Return ratio as decimal

9. calculateAmortizationTable(principal, annualRate, amortizationYears, yearsToShow = 5)
   - Use Canadian semi-annual compounding (same as payment calc)
   - For each year (1 to yearsToShow), calculate:
     - Remaining balance
     - Cumulative equity (principal paid down)
     - Cumulative interest paid
   - Return array of { year, balance, equity, interestPaid }

10. calculateAffordabilityBenchmarks(totalMonthlyCost, netMonthlyIncome)
    - For each benchmark (45%, 35%, 25% of net monthly income):
      - benchmarkAmount = netMonthlyIncome * percentage
      - amountToReach = benchmarkAmount - totalMonthlyCost
    - Return array of { percentage, label, benchmarkAmount, amountToReach, currentPercentage }
    - currentPercentage = totalMonthlyCost / netMonthlyIncome

### File: shared/taxCalc.js

Create these functions for Canadian (Alberta) income tax:

1. calculateFederalTax(grossIncome)
   - Basic personal amount: $16,129
   - Taxable income = grossIncome - 16129 (min 0)
   - Brackets:
     - $0–$57,375: 15%
     - $57,375–$114,750: 20.5%
     - $114,750–$158,468: 26%
     - $158,468–$220,000: 29%
     - $220,000+: 33%
   - Calculate marginal tax across brackets

2. calculateAlbertaTax(grossIncome)
   - Basic personal amount: $22,323
   - Taxable income = grossIncome - 22323 (min 0)
   - Brackets:
     - $0–$148,269: 10%
     - $148,269–$177,922: 12%
     - $177,922–$237,230: 13%
     - $237,230–$355,845: 14%
     - $355,845+: 15%

3. calculateCPP(grossIncome)
   - Rate: 5.95%
   - Max pensionable earnings: $71,300
   - Basic exemption: $3,500
   - Pensionable earnings = min(grossIncome, 71300) - 3500 (min 0)
   - CPP1 = pensionable * 0.0595, max $4,034.10
   - CPP2: 4% on earnings between $71,300 and $81,200, max $396
   - Return { cpp1, cpp2, total }

4. calculateEI(grossIncome)
   - Rate: 1.64%
   - Max insurable earnings: $65,700
   - Premium = min(grossIncome, 65700) * 0.0164, max $1,077.48

5. calculateNetIncome(grossIncome)
   - federalTax = calculateFederalTax(grossIncome)
   - albertaTax = calculateAlbertaTax(grossIncome)
   - cpp = calculateCPP(grossIncome)
   - ei = calculateEI(grossIncome)
   - totalDeductions = federalTax + albertaTax + cpp.total + ei
   - netAnnual = grossIncome - totalDeductions
   - netMonthly = netAnnual / 12
   - effectiveTaxRate = totalDeductions / grossIncome
   - Return all values

6. calculateDualIncome(income1, income2)
   - Calculate each independently (each has own CPP/EI caps)
   - Combine for household totals

Store tax table values in a config object at the top of the file with a TAX_YEAR = "2025" constant.

### File: shared/budgetCalc.js

1. calculateBudget(netMonthlyIncome, needs, wants, savings)
   - needs, wants, savings are arrays of { label, amount }
   - Calculate total for each bucket
   - Calculate percentage of net income for each bucket
   - Calculate goal amounts: 50%/30%/20% of net income
   - Compare actual vs goal
   - Return { needs: { total, percentage, goal, difference }, wants: {...}, savings: {...}, totalLivingCosts, remainingIncome }

### Tests

Write comprehensive tests for ALL of these functions. Use these known-good values to verify:

- $600,000 purchase, 5% ($30,000) down:
  - Principal: $570,000
  - CMHC: $22,800 (4% of $570,000)
  - Total mortgage: $592,800
  - At 4% rate, 25 years: monthly P+I should be approximately $3,118
  - Min down payment for $600K: $35,000 (5% of $500K + 10% of $100K)

- $150,000 gross income (Alberta):
  - Should produce approximately $8,200–$8,600 net monthly (the exact value depends on marginal bracket calculation — verify the math step by step, don't just match a single number)

- $800,000 purchase, 10% ($80,000) down:
  - Principal: $720,000
  - CMHC: $22,320 (3.10% of $720,000)
  - Min down payment: $55,000 (5% of $500K + 10% of $300K)

Run all tests and make sure they pass before moving on.
```

---

## PROMPT 2: Landing Page & Calculator UI

```
Now build the frontend UI for the calculator. This is for Chamberlain Real Estate Group (CREG), a Calgary real estate team. Match their website (chamberlaingroup.ca) branding exactly.

### Branding

Colours:
- Primary: #222 (dark charcoal — header, nav, buttons)
- Background: #fff (white) and #f7f7f7 (light grey alternating sections)
- Accent: #0b64c5 (blue — links, focus states, CTAs)
- Success: #3c8227 (green — positive indicators, within-budget)
- Danger: #dc3545 (red — over budget, warnings)
- Muted text: #8e8e8e
- Borders: #ccc

Typography (Google Fonts):
- Headings: "Playfair Display" (serif)
- Body/UI: "Poppins" (sans-serif)

Layout:
- Clean, professional, premium feel
- Generous whitespace
- Responsive — must work beautifully on mobile phones (agents use this in the field)

### Landing Page (/)

Header:
- Dark charcoal (#222) background
- CREG logo on the left (use placeholder for now, we'll add the real logo later)
- "Real Broker" text/logo on the right

Hero section:
- Headline (Playfair Display): "Sign up for our weekly newsletter and get access to our affordability calculator"
- Subheadline (Poppins): "Plan your home purchase with confidence — powered by Chamberlain Real Estate Group"
- House illustration or clean real estate imagery (use a tasteful placeholder)

Signup form (below hero):
- First Name, Last Name, Email, Cell Phone
- Consent checkbox: "By signing up, you consent to receiving our newsletter and your information being shared with your Chamberlain Real Estate Group agent to provide personalised real estate services."
- Link text under checkbox: "View our Privacy Policy"
- Submit button: "Get Access" (dark charcoal background, white text)

After signup → show verification code input:
- "We've sent a verification code to your email. Enter it below."
- 6-digit code input
- "Verify" button
- (For now, just skip verification and go straight to the calculator — we'll wire up real auth in Phase 3)

### Calculator Page (/calculator)

Three sections in a clean tabbed or scrollable layout. All calculations use the functions from Phase 1 (src/utils/). All calculations update in real-time as inputs change.

#### Section 1: Mortgage Data Input

Left column — inputs:
- Purchase Price: currency input, default $600,000
- Down Payment: currency input, default $30,000
  - Show calculated percentage next to it (e.g., "5.00%")
  - Show equity amount (same as down payment) and CMHC cost
- Interest Rate: percentage input, default 4.00%
- Amortization Period: number input, default 25 years
  - If down payment < 20%, show note: "Max 25 years for insured mortgages"
- Property Tax Mill Rate: number input, default 6.2
  - Helper text: "Per $1,000 of assessed value"
- Condo Fees: currency input, default $0
- Homeowner's Insurance: currency input, default $3,500
  - Helper text: "Typical range for Calgary homes: $2,500–$4,000/yr"
- Heat Allowance: currency input, default $150/month, shown as read-only with small note: "Standard estimate; your lender may use a different amount"
- Other Monthly Debt Payments: currency input, default $0
  - Helper text: "Car loans, student loans, lines of credit, etc. — used for TDS qualification"

Right column — calculated results:
- Est. Monthly Mortgage (P+I): large bold number
- Total Monthly Cost: large bold number (P+I + tax + condo + insurance)
- Percentage of NET Income (auto-linked from income section)
- Mortgage Qualification Rules box:
  - "Mortgage Rules (Gross)" header
  - GDS 39%: show threshold amount and "Amount to Reach"
  - TDS 44%: show threshold amount and "Amount to Reach"
  - Stress test rate used, shown in small text
- Affordability Benchmarks box:
  - "Affordability (Net)" header
  - 45% of Net: amount and difference
  - 35% of Net: amount and difference
  - 25% of Net: amount and difference
- Amortization Table:
  - 5 rows (Year 1-5)
  - Columns: Year, Balance, Equity, Interest Paid

#### Section 2: Personal Income Data Input

- Income: currency input, default $150,000
- Monthly: auto-calculated (income / 12)
- Taxes: auto-calculated percentage from tax engine
- Net Monthly: auto-calculated from tax engine
- "Add Second Income" toggle — shows duplicate income field
- Rental Income: currency input, default $0
  - Show "Annual" amount next to it
  - Show "100%" label (full rental income displayed)
  - Note: "50% used for mortgage qualification. Some lenders may use up to 80%."
- Adjusted Monthly Mortgage: total monthly cost including rental offset
- Override toggle: "I know my exact net income" — lets user type in their net monthly directly
- "Tax tables last updated: 2025 tax year" in small muted text

#### Section 3: Actual Living Costs

Three sub-sections with colour-coded headers:

NEEDS (target: 50% of net):
- Total Mortgage (auto-filled from Section 1, read-only, greyed slightly)
- Utilities: $0
- Groceries: $0
- Car Payment: $0
- Insurance (auto/life): $0
- Cell Phone: $0
- Child Care: $0
- Credit Card: $0
- Other 1: editable label + $0
- Other 2: editable label + $0
- TOTAL NEEDS: calculated
- Percentage of net income shown (colour: green if ≤ 50%, red if > 50%)

WANTS (target: 30% of net):
- Clothing: $0
- Subscriptions: $0
- Entertainment: $0
- Future Travel: $0
- Other 1: editable label + $0
- Other 2: editable label + $0
- TOTAL WANTS: calculated
- Percentage of net income shown (colour: green if ≤ 30%, red if > 30%)

SAVINGS (target: 20% of net):
- Savings: $0
- Investments: $0
- Donations/Debt: $0
- Other 1: editable label + $0
- Other 2: editable label + $0
- TOTAL SAVINGS: calculated
- Percentage of net income shown (colour: green if ≥ 20%, red if < 20%)

Summary box:
- TOTAL: sum of all three buckets
- Difference: net monthly income - total (positive = surplus, negative = deficit)
- Goal for Living Costs table:
  - 50% | Needs | goal amount | actual amount
  - 30% | Wants | goal amount | actual amount
  - 20% | Savings | goal amount | actual amount

### Important UX Notes
- All currency inputs should format as Canadian dollars ($X,XXX.XX) on blur
- All calculations update instantly as the user types
- Mobile responsive — stack columns vertically on small screens
- Use the calculation functions from shared/ folder — do NOT duplicate math logic in components
- Do NOT add input validation in this phase — that comes in Phase 7
```

---

## PROMPT 3: Database & Authentication

```
Add authentication with email verification codes. Use PostgreSQL for the database and SendGrid for sending emails.

### Database Schema

Create these tables:

1. users
   - id: UUID primary key
   - email: unique, not null
   - first_name: string
   - last_name: string
   - phone: string
   - user_type: enum ('lead', 'agent', 'admin')
   - created_at: timestamp
   - updated_at: timestamp

   User type rules:
   - If email ends with @chamberlaingroup.ca → check admin list
   - Admin emails: jared@chamberlaingroup.ca, jessica@chamberlaingroup.ca
   - All other @chamberlaingroup.ca emails → 'agent'
   - All other emails → 'lead'

2. verification_codes
   - id: UUID primary key
   - email: string, not null
   - code: 6-digit string
   - expires_at: timestamp (10 minutes from creation)
   - attempts: integer, default 0
   - used: boolean, default false
   - created_at: timestamp

3. sessions
   - id: UUID primary key
   - user_id: foreign key to users
   - token: unique string
   - expires_at: timestamp
     - Lead sessions: 30 days
     - Agent/Admin sessions: no expiry (until explicit logout)
   - created_at: timestamp

4. calculations
   - id: UUID primary key
   - user_id: foreign key to users
   - client_email: string (nullable — for agent calculations on behalf of clients)
   - calculation_data: JSONB (stores all inputs and results)
   - created_at: timestamp

### API Endpoints

POST /api/auth/request-code
- Body: { email, firstName, lastName, phone }
- If @chamberlaingroup.ca email: only require email (no name/phone needed)
- If email already exists in our users table (returning lead): only require email, skip name/phone. Return { success: true, isReturning: true } so the frontend knows to skip form fields.
- If new lead: require all fields (firstName, lastName, phone)
- Generate 6-digit code, store in verification_codes
- Send code via SendGrid to the email
- Rate limit: max 3 codes per email per 15 minutes
- Response: { success: true, isTeamMember: boolean, isReturning: boolean }

POST /api/auth/verify-code
- Body: { email, code }
- Check code exists, not expired, not used, attempts < 3
- If wrong code: increment attempts
- If correct: mark as used, create/update user, create session
- Response: { success: true, token, user: { email, firstName, lastName, userType } }

POST /api/auth/logout
- Header: Authorization: Bearer <token>
- Delete session
- Response: { success: true }

GET /api/auth/me
- Header: Authorization: Bearer <token>
- Validate session token and expiry
- Response: { user: { id, email, firstName, lastName, userType } }

### Frontend Auth Flow

The landing page always shows the full form (first name, last name, email, phone, consent checkbox).

**Smart form flow:**
1. User enters email first
2. On email blur, call a lightweight check endpoint (or include in request-code response): does this email already exist?
3. If returning lead: hide name/phone/consent fields, show message "Welcome back! We've sent a verification code to your email."
4. If new lead: keep full form visible, require all fields
5. If @chamberlaingroup.ca email: hide name/phone/consent fields, show team login flow
6. Submit to POST /api/auth/request-code
7. On success, show verification code input
8. User enters code, submits to POST /api/auth/verify-code
9. On success, store token in localStorage
   - Leads → redirect to /calculator
   - Agents/Admins → redirect to /dashboard (built in Phase 5, for now redirect to /calculator)
10. On every page load, call GET /api/auth/me to validate session
11. If session invalid/expired, redirect to landing page

Add a new endpoint for the email check:

POST /api/auth/check-email
- Body: { email }
- Response: { exists: boolean, isTeamMember: boolean }
- This is called on email field blur to determine which form fields to show

### SendGrid Setup

Use SendGrid's API to send verification emails. The email should be branded:
- From: "Chamberlain Real Estate Group" <noreply@chamberlaingroup.ca> (or whatever SendGrid allows)
- Subject: "Your Verification Code"
- Body: Clean HTML email with CREG branding, showing the 6-digit code prominently
- Include: "This code expires in 10 minutes."

### Environment Variables Needed
- DATABASE_URL (PostgreSQL connection string — Replit provides this)
- SENDGRID_API_KEY
- SESSION_SECRET (random string for signing tokens)
```

---

## PROMPT 4: Follow Up Boss Integration

```
Add Follow Up Boss (FUB) API integration. FUB is the CRM used by Chamberlain Real Estate Group.

### Environment Variable
- FUB_API_KEY (Follow Up Boss API key)

### File: src/server/fub.js

FUB API base URL: https://api.followupboss.com/v1
Auth: Basic auth with API key as username, no password.

Create these functions:

1. searchContact(email)
   - GET /people?email={email}
   - Returns the contact if found, null if not

2. createContact({ email, firstName, lastName, phone })
   - POST /people
   - Body: {
       firstName, lastName,
       emails: [{ value: email }],
       phones: [{ value: phone }],
       source: "Affordability Calculator",
       tags: ["weekly newsletter", "affordability calculator access"],
       assignedTo: "jaredc@chamberlaingroup.ca"
     }
   - Returns the created contact

3. updateContactTags(personId, tagsToAdd)
   - First GET the contact to get existing tags
   - PUT /people/{personId} with merged tags array
   - Only add tags that don't already exist

4. pushNote(personId, noteBody)
   - POST /notes
   - Body: { personId, body: noteBody }
   - noteBody is the formatted mortgage scenario text

5. sendEmail(personId, subject, body)
   - POST /emails
   - Body: { personId, subject, body }
   - Used for agent alert emails and client summary emails

6. getAssignedAgent(personId)
   - GET /people/{personId}
   - Return the assignedTo user info (name, email)

7. searchContacts(query)
   - GET /people?search={query}
   - Used by team dashboard for client selector
   - Returns array of contacts

### Integration Points

#### On Lead Signup (modify POST /api/auth/request-code):
After creating the user in our database:

IF new lead (not @chamberlaingroup.ca):
  1. Search FUB for existing contact by email
  2. IF found:
     - Add tags "weekly newsletter" and "affordability calculator access" (don't duplicate)
     - DO NOT change assigned agent
     - Get assigned agent info
     - Send alert email to assigned agent:
       Subject: "Affordability Calculator Access — [Lead Name]"
       Body: "[First Name] [Last Name] is now using the affordability calculator. Any mortgage calculations they save will be saved for reference as notes in Follow Up Boss."
  3. IF not found:
     - Create new contact in FUB with:
       - Tags: "weekly newsletter", "affordability calculator access"
       - Source: "Affordability Calculator"
       - Assigned to: jaredc@chamberlaingroup.ca

#### On Calculation Save (new endpoint POST /api/calculations):
- Save calculation to our database
- Format the note:
  🏠 Affordability Calculator Scenario — [Date in format: Mar 23, 2026]
  Purchase: $[price] | Down: $[amount] ([%])
  Monthly Mortgage (P+I): $[amount] | Total Monthly: $[amount]
  Income: $[gross] gross | $[net] net monthly
  Housing costs: [%] of net income
- Push note to FUB contact
- Response: { success: true, calculationId }

### New API Endpoints

POST /api/calculations
- Auth required
- Body: { calculationData: { ...all inputs and results }, clientEmail?: string }
- If clientEmail provided (agent saving for a client): look up client in FUB
- If no clientEmail (lead saving their own): use the logged-in user's email
- Save to database + push FUB note
- Response: { success: true }

GET /api/calculations
- Auth required
- If lead: return own calculations
- If agent: return calculations where user_id matches OR client_email matches their FUB assigned clients
- If admin: return all calculations
- Response: { calculations: [...] }

Add a "Save Calculation" button to the calculator UI that triggers POST /api/calculations.

### Error Handling
- Wrap ALL FUB API calls in try/catch
- If FUB is unreachable during signup: still create the user in our database and let them access the calculator. Log the FUB error. Show no error to the user — retry the FUB sync later or on next login.
- If FUB is unreachable during calculation save: save to our database, show toast "Saved locally. CRM sync will retry automatically." Queue for retry.
- Never let a FUB API failure block the user from using the calculator.
```

---

## PROMPT 5: Team Dashboard

```
Build the team dashboard for @chamberlaingroup.ca users. This is where agents manage client calculations.

### Route: /dashboard

Only accessible to users with userType 'agent' or 'admin'. Redirect leads to /calculator.

### Dashboard Layout

Top nav bar (dark charcoal #222):
- CREG logo (left)
- "Calculator" link | "Dashboard" link (centre, highlight active)
- Agent name + "Logout" button (right)

### Dashboard Sections

#### 1. Client Selector (top of page)
- Search input: "Search clients by name or email..."
- Calls GET /api/fub/search?q={query} which proxies to FUB searchContacts
- Shows results in a dropdown with name, email, phone
- Selecting a client loads their info and pre-fills the calculator
- "Quick Calc (no client)" button to use calculator without selecting a client

#### 2. Calculator (same as lead calculator)
- Identical to the /calculator page
- But with additional controls at the top:
  - If client selected: show client name/email banner
  - "Save as Note to FUB" button — pushes the formatted note
  - "Email Summary to Client" button — sends branded email via FUB
  - "Save Note + Email" button — does both
- If no client selected: show "Save" button (saves to our DB only) and "Email to..." button that prompts for a client email address, then sends the branded summary to that email via FUB

#### 3. Client History (below calculator)
- Table showing saved calculations
- Columns: Date, Client Name, Client Email, Purchase Price, Down Payment, Monthly Cost
- Click a row to load that calculation back into the calculator
- Agents see only calculations for clients assigned to them in FUB
- Admins (jared@chamberlaingroup.ca, jessica@chamberlaingroup.ca) see ALL calculations

### New API Endpoints

GET /api/fub/search?q={query}
- Auth required (agent/admin only)
- Proxies to FUB searchContacts
- Returns simplified contact list: [{ id, name, email, phone }]

GET /api/fub/my-clients
- Auth required (agent/admin only)
- For agents: calls FUB API to get contacts assigned to the logged-in agent
- For admins: returns all contacts (or a recent subset)
- Returns [{ id, name, email, phone, lastCalculation }]

POST /api/calculations/email
- Auth required (agent/admin only)
- Body: { calculationId, clientEmail }
- Sends a branded HTML email to the client with the calculation summary
- Email template:
  - CREG branding (logo, colours)
  - "Your Mortgage Scenario from Chamberlain Real Estate Group"
  - All calculation details formatted nicely
  - Agent's name and email at the bottom (pulled from the logged-in agent's profile)
  - "Have questions? Reply to this email to reach your agent directly."

### Navigation Updates
- Leads: show "Calculator" in nav, no Dashboard link
- Agents/Admins: show both "Calculator" and "Dashboard" links
- If agent/admin goes to /, redirect to /dashboard
- If lead goes to /dashboard, redirect to /calculator
```

---

## PROMPT 6: Auto-Save & Email Summaries

```
Add auto-save functionality for lead calculations and polish the email summary feature.

### Auto-Save for Leads

When a lead is logged in and using the calculator:
- Add a "Save This Scenario" button prominently below the calculator results
- When clicked:
  1. Save calculation to our database (POST /api/calculations)
  2. Push formatted note to their FUB contact automatically
  3. Show a brief success toast: "Scenario saved! Your agent has been notified."
- Leads can save multiple scenarios
- Show a "My Saved Scenarios" section below the calculator:
  - List of previously saved calculations with date and key numbers (purchase price, down payment, monthly cost)
  - Click to reload a scenario into the calculator

### Branded Email Template

Create a polished HTML email template for calculation summaries sent to clients:

Design:
- Header: CREG logo on dark charcoal background
- Body on white background
- "Your Mortgage & Budget Scenario" heading (Playfair Display style via web-safe serif fallback)

Content sections:
1. Mortgage Summary
   - Purchase Price, Down Payment (amount + %), CMHC Insurance
   - Monthly P+I, Total Monthly Cost
   - Interest Rate, Amortization Period

2. Qualification Snapshot
   - GDS ratio and 39% threshold
   - TDS ratio and 44% threshold
   - Stress test rate used

3. Income Summary
   - Gross income, Net monthly income
   - Rental income (if any)

4. Budget Overview
   - Needs/Wants/Savings totals with percentages
   - Within target or over

5. 5-Year Equity Preview
   - Simple table from amortization data

Footer:
- Agent name and email (from logged-in agent's profile)
- "This is an estimate for planning purposes. Consult your mortgage broker for exact qualification."
- CREG logo small

### Polish
- Add loading spinners on all async operations
- Add error toasts for failed API calls
- Add success toasts for saves and emails sent
```

---

## PROMPT 7: Input Validation & Edge Cases

```
Add comprehensive input validation and handle all edge cases for Canadian mortgage rules.

### Mortgage Input Validation

Purchase Price:
- Minimum: $10,000
- Maximum: no hard cap, but show warning if > $2,000,000
- Must be a positive number
- If > $1,500,000 and down payment < 20%: show error "Insured mortgages are limited to $1,500,000. A minimum 20% down payment is required for this purchase price."

Down Payment:
- Cannot exceed purchase price
- Cannot be negative or zero
- Enforce minimum down payment rules:
  - If below minimum, show: "Minimum down payment for a $X home is $Y (Z%)"
  - Calculate minimum using calculateMinDownPayment()
- If down payment < 20%, enforce max 25-year amortization:
  - Auto-cap at 25 if user tries to enter more
  - Show note: "Maximum 25-year amortization for insured mortgages (less than 20% down)"

Interest Rate:
- Minimum: 0.01%
- Maximum: 25% (show warning above 15%)
- Must be a positive number

Amortization:
- Minimum: 1 year
- Maximum: 25 years if insured (< 20% down), 30 years if conventional (>= 20% down)
- Whole numbers only

Property Tax Mill Rate:
- Minimum: 0
- Maximum: 50 (show warning above 20)
- If user enters something like 0.0062, show helper: "Did you mean 6.2? Enter the mill rate per $1,000 of assessed value."

Condo Fees:
- Minimum: $0
- Maximum: $5,000/month (show warning above $2,000)

Homeowner's Insurance:
- Minimum: $0
- Maximum: $20,000/year (show warning above $10,000)

### Income Validation

Gross Income:
- Minimum: $0
- Maximum: $10,000,000
- If $0, show all qualification ratios as N/A instead of infinity

Rental Income:
- Minimum: $0
- Maximum: $20,000/month

### Budget Validation
- All amounts minimum $0
- Custom labels: max 30 characters
- Total living costs warning if > 100% of net income

### Error Display
- Show validation errors inline below the input field in red (#dc3545)
- Don't block other calculations — if one input is invalid, still calculate with valid inputs
- Show warnings in amber/yellow (#f0ad4e) for unusual but valid values

### Loading & Error States
- Show skeleton loader while checking auth on page load
- Show error message if FUB API is unreachable: "Unable to connect to CRM. Calculations still work — save will be available when connection is restored."
- Retry failed API calls once after 3 seconds, then show error

### Privacy Policy Page
- Create a simple /privacy page
- Include standard PIPEDA/PIPA-compliant language about data collection:
  - What data is collected (name, email, phone, calculation data)
  - How it's used (to provide real estate services, send newsletters)
  - Who it's shared with (your assigned Chamberlain Real Estate Group agent)
  - How to opt out (email jared@chamberlaingroup.ca)
- Link the "View our Privacy Policy" text on the landing page to this page
- This is a basic placeholder — the team should have a lawyer review it
```

---

## PROMPT 8: Deployment & Custom Domain

```
Prepare the app for production deployment on Replit.

### Environment Variables Checklist
Make sure all of these are set in Replit Secrets:
- DATABASE_URL (should already be set by Replit PostgreSQL)
- SENDGRID_API_KEY
- FUB_API_KEY
- SESSION_SECRET (generate a random 64-character string)

### Production Hardening
- Ensure all API routes have proper error handling (no unhandled promise rejections)
- Add rate limiting to auth endpoints (already have code-level limits, add express-rate-limit middleware)
- Ensure CORS is configured to only allow the custom domain
- Set secure cookie flags for sessions
- Add helmet.js for security headers
- Ensure database connection pooling is configured

### Custom Domain Setup

The app will be deployed at calculator.chamberlaingroup.ca.

In Replit:
1. Go to the Deployments tab
2. Click "Custom Domain"
3. Enter: calculator.chamberlaingroup.ca

In the DNS provider for chamberlaingroup.ca:
- Add a CNAME record:
  - Host: calculator
  - Value: (the Replit deployment URL provided)
  - TTL: 3600

### Final Checklist
- [ ] All calculator math is accurate (test with known values)
- [ ] Signup flow works end-to-end (signup → code → verify → calculator)
- [ ] Team login works (agent email → code → dashboard)
- [ ] FUB integration creates/updates contacts correctly
- [ ] FUB notes are pushed on calculation save
- [ ] Agent alerts fire for existing leads
- [ ] Client history shows correct data (agents: own, admins: all)
- [ ] Email summaries send properly
- [ ] Mobile responsive on iPhone and Android
- [ ] All input validation works
- [ ] Error states are handled gracefully
- [ ] Custom domain resolves correctly
```
