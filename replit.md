# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## CREG Affordability Calculator

A branded affordability calculator web app for Chamberlain Real Estate Group (CREG), serving as both a lead magnet and a field tool for agents.

### Architecture
- React frontend (artifacts/creg-calculator)
- Node.js/Express backend (artifacts/api-server)
- PostgreSQL database (lib/db)
- Shared calculation engine (shared/)

### Shared Calculation Engine (`shared/`)

Pure JavaScript math functions used by both frontend and backend:

- `shared/mortgageCalc.js` — Canadian mortgage math: CMHC, min down payment, monthly payment (semi-annual compounding), stress test rate, GDS/TDS ratios, amortization table, affordability benchmarks, closing costs, bridge financing (simple interest, overlap carrying), total cash to close, walk-away number
- `shared/taxCalc.js` — Alberta 2025 income tax: federal tax, provincial tax, CPP, EI, net income, dual income
- `shared/budgetCalc.js` — Budget bucketing with 50/30/20 goal comparison

Run tests: `node shared/tests.js` (90/92 pass; 2 pre-existing tax table failures unrelated to new features)

### Calculator Features
- **Full mode** (3-section): Income → Budget → Mortgage
- **Mortgage-only mode**: Single section, same math
- **Both modes include**:
  - Home Sale Equity (selling to buy next home)
  - Bridge Financing (when purchase closes before sale; simple interest formula)
  - Buyer Closing Costs (5 fields, collapsible)
  - Total Cash to Close bar (down payment + closing + bridge)
  - Walk Away Number (sale price − all obligations; only when selling)
  - Footer disclaimer

### Build Phases
- Phase 1 ✅ — Math engine + tests
- Phase 2 ✅ — Landing page + calculator UI (CREG branding, all 3 sections)
- Phase 3 ✅ — Database + authentication (PostgreSQL schema, SendGrid email verification, session management)
- Phase 4 ✅ — Follow Up Boss CRM integration (lead sync, agent alerts, calculation notes, save endpoint)
- Phase 5 ✅ — Team dashboard (AuthContext, shared CalculatorSections, DashboardPage, FUB search routes, email endpoint)
- Phase 6 ✅ — Closing costs, bridge financing, total cash to close, walk-away number (both modes), footer disclaimer
- Phase 7 — Auto-save + email templates
- Phase 8 — Validation + edge cases + privacy page
- Phase 9 — Deploy + custom domain (calculator.chamberlaingroup.ca)

### Auth System (Phase 3)
- **DB Tables**: users, verification_codes, sessions, calculations (Drizzle ORM)
- **User types**: lead (public), agent (@chamberlaingroup.ca), admin (jared/jessica@chamberlaingroup.ca)
- **API routes**: POST /api/auth/check-email, /request-code, /verify-code, /logout, GET /api/auth/me
- **SendGrid**: Sends branded 6-digit code emails from noreply@chamberlaingroup.ca
- **Rate limiting**: Max 3 codes per email per 15 minutes; max 3 verify attempts per code
- **Sessions**: Leads expire after 30 days; agents/admins never expire
- **Frontend**: Smart form (hides name/phone for returning leads and team), email blur check, real API calls, localStorage token, route protection on /calculator

## Packages

### `artifacts/creg-calculator` (`@workspace/creg-calculator`)

React + Vite frontend for the CREG Affordability Calculator. Serves at `/`.

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
