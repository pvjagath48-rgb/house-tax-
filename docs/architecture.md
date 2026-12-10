# NIVARA — System Architecture & Master Implementation Plan

**Project:** NIVARA – Digital Property Tax Management System  
**Tagline:** _"Smarter Properties. Transparent Taxation. Digital Governance."_  
**Phase:** Phase 1 — Workspace Inspection & Architecture  
**Location:** `house-tax-system/` (isolated monorepo inside the workspace root)

---

## 1. Workspace Inspection Summary

An inspection of `d:\inventory management system` revealed:

- **Existing Root Application:** A pre-existing, unrelated frontend-only application (`nexus-inventory-experience`, React 18 + Vite 6 + TypeScript) resides in the workspace root alongside `Inventory Management/`, `Inventory-Management-System/`, and `Inventory-Management-System-GitHub/`.
- **Git State:** Tracked on branch `main` (`origin` -> `https://github.com/pvjagath48-rgb/inventory.git`) with a clean working tree.
- **Installed Runtime & Tools:**
  - Node.js `v24.21.0`
  - npm `11.19.0`
  - `npx` available
  - Docker CLI installed (`C:\Program Files\Docker\Docker\resources\bin\docker.exe`)
  - `pnpm` and global `supabase` CLI are not pre-installed (`npx supabase` can be used when needed).

### Workspace Isolation Decision

To respect existing project files and avoid overwriting anything in the root directory, **all NIVARA source code, migrations, configuration, and documentation are strictly scoped under `house-tax-system/`**, matching the target monorepo layout.

---

## 2. Target Monorepo Architecture

```text
house-tax-system/
|-- frontend/                     # React + Vite + TypeScript SPA (Vercel target)
|   |-- src/
|   |   |-- animations/           # GSAP scroll timelines & Framer Motion variants
|   |   |-- assets/               # Architectural SVG/visual assets & fonts config
|   |   |-- components/           # Shared UI primitives, 3D hero, modals, charts
|   |   |-- context/              # AuthContext, ReducedMotion, Cursor, Toast state
|   |   |-- hooks/                # TanStack Query hooks & utility hooks
|   |   |-- layouts/              # PublicLayout, CitizenLayout, AdminLayout
|   |   |-- pages/                # Landing, Auth, Citizen Portal, Admin Portal
|   |   |-- services/             # Typed API client & Supabase browser client
|   |   |-- types/                # Shared TypeScript domain interfaces
|   |   |-- utils/                # Formatting, validation schemas, helpers
|   |   |-- App.tsx
|   |   |-- main.tsx
|   |-- public/
|   |-- .env.example
|   |-- package.json
|
|-- backend/                      # Express.js + TypeScript REST API (Render target)
|   |-- src/
|   |   |-- config/               # Env validation (Zod), Supabase clients, Razorpay, logger
|   |   |-- controllers/          # HTTP request/response orchestration
|   |   |-- middleware/           # Auth JWT, RBAC, Zod validate, rate limit, error handler
|   |   |-- repositories/         # Supabase PostgreSQL data access layer
|   |   |-- routes/               # Versioned/modular Express routers (/api/*)
|   |   |-- services/             # Tax engine, payment verification, PDF receipts, audit
|   |   |-- types/                # Express Request extensions & domain types
|   |   |-- utils/                # Money/paise arithmetic, crypto, upload validation
|   |   |-- validators/           # Zod schemas for all endpoints
|   |   |-- app.ts
|   |   |-- server.ts
|   |-- tests/                    # Vitest + Supertest integration & unit suites
|   |-- .env.example
|   |-- package.json
|
|-- supabase/
|   |-- migrations/               # Ordered SQL schema, indexes, functions, RLS policies
|   |-- seed.sql                  # Clearly labeled development-only seed dataset
|
|-- docs/
|   |-- architecture.md           # This document
|   |-- api-documentation.md      # REST endpoint specifications (Phase 6+)
|   |-- database-schema.md        # ERD & table/RLS documentation (Phase 5)
|   |-- deployment-guide.md       # Vercel, Render, Supabase setup (Phase 16)
|
|-- .gitignore
|-- README.md
```

---

## 3. High-Level System Architecture

```mermaid
flowchart LR
    U[Citizen / Admin Browser] -->|HTTPS + JWT| FE[Vercel: React + Vite SPA]
    FE -->|REST JSON + Bearer Token| BE[Render: Express + TS API]
    FE -->|Supabase Auth PKCE/Session| SBA[Supabase Auth]
    BE -->|Verify JWT & Admin User Ops| SBA
    BE -->|Service Role / User-Scoped Queries| PG[(Supabase PostgreSQL + RLS)]
    BE -->|Private Doc Upload/Signed URLs| ST[(Supabase Storage)]
    FE -->|Checkout UI| RZP[Razorpay Gateway]
    BE -->|Create Order / Verify Signature| RZP
    RZP -->|Signed Webhook POST| BE
```

### Key Trust & Security Boundaries

1. **Browser (Untrusted Client):**
   - Holds only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, and `VITE_RAZORPAY_KEY_ID` (public key).
   - Never receives `SUPABASE_SERVICE_ROLE_KEY` or `RAZORPAY_KEY_SECRET`.
   - Frontend calculations and payment callbacks are treated strictly as UX previews/triggers, never as authoritative truth.
2. **Express REST API (Trusted Application Server):**
   - Verifies Supabase Bearer JWTs on every protected endpoint via `supabase.auth.getUser(token)` and fetches the user's `profiles` row (`role`, `is_active`).
   - Enforces Role-Based Access Control (`citizen` vs `admin` / `super_admin`) and resource ownership checks.
   - Executes all tax calculations, Razorpay order creation, HMAC signature verification, idempotent payment finalization, PDF receipt generation, and audit logging server-side.
3. **Supabase PostgreSQL + RLS (Defense-in-Depth Data Layer):**
   - Row Level Security enabled on all 12 tables so citizens can only read/write their own authorized records even at the database policy level.
   - Atomic PostgreSQL functions (`SECURITY DEFINER` with explicit search_path) handle payment finalization and receipt numbering under row locks.

---

## 4. Core Domain & Security Design Decisions

### 4.1 Monetary Representation & Arithmetic

- **Database:** `NUMERIC(14,2)` with `CHECK (amount >= 0)` constraints for clear reporting and exact decimal storage.
- **Application Layer:** Integer **paise** (`1 INR = 100 paise`) arithmetic via dedicated `toPaise()` / `fromPaise()` helpers to prevent IEEE-754 floating-point rounding bugs.
- **Razorpay:** Orders always receive exact integer paise (`amountInPaise`).

### 4.2 Authentication & Role Separation

- **Citizen Registration:** Public signup (`POST /api/auth/register` or Supabase Auth) strictly creates `role = 'citizen'`. Any client-supplied `role` field is rejected/ignored by Zod and enforced by database defaults/triggers.
- **Admin Access:** Protected behind dedicated `/admin/login` and `/admin/*` routes in the frontend and `requireRole('admin', 'super_admin')` middleware in the backend. Admin privileges are provisioned exclusively via a trusted server-side script or SQL procedure using the service role.

### 4.3 Property Verification Integrity

- Citizen property submissions enter with `verification_status = 'pending'`.
- Citizens can upload ownership documents (validated by MIME type, extension, and size limit up to 5 MB) to a private Supabase Storage bucket (`property-documents`).
- Edits to critical property attributes (e.g., `built_up_area`, `land_area`, `ward_id`, `usage_category`, `property_type`) on a verified property either are blocked or reset verification to `'pending'` for re-audit.
- Only authenticated admins can set `verification_status` to `'verified'` or `'rejected'` (with reason), emitting an immutable `admin_activity_logs` entry.

### 4.4 Configurable Tax Calculation Engine

- Rather than hardcoding municipal rates, admins configure `tax_rules` keyed by `ward_id` (or global default), `property_type`, `usage_category`, `assessment_year`, `rate_per_sqft`, `rebate_percent`, `rebate_deadline`, `penalty_rate_percent`, and `due_date`, with an integer `version`.
- Generating or calculating a `tax_assessment` executes server-side, stores line items in `tax_assessment_items`, and snapshots `tax_rule_id`, `rule_version`, and `calculation_snapshot` (JSONB) on the assessment so historical bills remain auditable and immutable when future rules change.

### 4.5 Payment Processing, Webhooks & Simulated Mode

- **Idempotency:** Every payment initiation binds to a unique `idempotency_key` and `razorpay_order_id`. Finalization runs inside an atomic PostgreSQL function using `SELECT ... FOR UPDATE` locks and unique constraints on `gateway_payment_id` to guarantee zero duplicate credits when both `/api/payments/verify` and `/api/payments/webhook` fire.
- **Webhook Raw Body:** Express mounts `express.raw({ type: 'application/json' })` specifically on `/api/payments/webhook` prior to `express.json()` so HMAC-SHA256 verification against `X-Razorpay-Signature` uses the exact raw bytes.
- **Simulated Mode (Dev/Demo Only):** Controlled by `ENABLE_SIMULATED_PAYMENTS=true`. Simulated transactions record `is_simulated = true` and `payment_mode = 'simulated'`, display clear `"SIMULATED PAYMENT"` banners in UI and PDF receipts, and never masquerade as live financial settlements.

### 4.6 Authoritative PDF Receipts

- Generated server-side via `pdfkit` from verified `receipts` + `payments` + `tax_assessments` + `properties` + `profiles` records on `GET /api/receipts/:id/download`.
- Frontend provides inline preview, print, and PDF download directly from the backend stream.

### 4.7 Public Landing Statistics

- `GET /api/public/stats` returns real-time aggregated totals (`registered_properties`, `total_assessments`, `taxes_collected`, `outstanding_dues`) via an aggregate DB query/RPC with zero PII exposure.
- If the backend is unreachable or errors, the landing page displays a clean unavailable/syncing state—never fabricated numbers.

---

## 5. Architectural Risks & Dependencies

| #   | Risk / Dependency                                           | Impact                                                                                                               | Mitigation Strategy                                                                                                                                                                                                                                     |
| --- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Node v24 & React 18 / Three.js ecosystem compatibility**  | Build or peer-dependency conflicts (`@react-three/fiber` v8 targets React 18, Windows `rollup` native binary quirks) | Pin compatible versions: `react@^18.3.1`, `@react-three/fiber@^8.17.10`, `@react-three/drei@^9.117.3`, `three@^0.169.0`, `vite@^6.x`, and verify `npm install` + `tsc` + `vite build` early in Phase 2/3.                                               |
| 2   | **External Credentials (Supabase & Razorpay)**              | Live auth, DB queries, and Razorpay orders require provisioned project keys                                          | Provide strict Zod env validation, complete `.env.example` templates, and clear setup instructions; build repository/gateway abstractions testable offline with Vitest + Supertest doubles and runnable against live Supabase once `.env` is populated. |
| 3   | **Webhook vs. Verify Race Condition**                       | Simultaneous frontend callback and Razorpay webhook could double-mark an assessment paid                             | Enforce unique DB constraint on `gateway_payment_id` + atomic SQL transaction (`finalize_verified_payment`) with row locking and status guard (`status <> 'captured'`).                                                                                 |
| 4   | **Raw Body Signature Verification**                         | Global `express.json()` mutates body and breaks Razorpay webhook HMAC verification                                   | Register `express.raw({ type: 'application/json' })` on `/api/payments/webhook` before `express.json()`.                                                                                                                                                |
| 5   | **3D Canvas & GSAP Performance on Mobile / Reduced Motion** | Heavy WebGL or scroll animations degrade mobile FPS or violate accessibility                                         | Wrap Three.js in WebGL availability + viewport/reduced-motion guards, lazy-load 3D components, and respect `prefers-reduced-motion` across GSAP and Framer Motion.                                                                                      |
| 6   | **Existing Root Project Collision**                         | Accidental edits to `d:\inventory management system\src` or root `package.json`                                      | Keep all NIVARA files strictly inside `d:\inventory management system\house-tax-system\`.                                                                                                                                                               |

---

## 6. 16-Phase Implementation Plan

| Phase        | Scope & Deliverables                                                                                                                                                                                          | Verification Criteria                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Phase 1**  | Workspace inspection, architecture specification, risk analysis, 16-phase plan                                                                                                                                | Architecture doc reviewed & verified (`docs/architecture.md`)     |
| **Phase 2**  | Monorepo scaffolding (`frontend/`, `backend/`, `supabase/`, `docs/`, `.gitignore`, `README.md`), dependency installation, TypeScript/ESLint/Prettier/Vitest setup                                             | `frontend` & `backend` build, typecheck, and smoke tests pass     |
| **Phase 3**  | NIVARA Design System tokens (`#050706`, `#00E58A`), typography (`Space Grotesk`, `Inter`, `Manrope`), reusable UI kit, motion presets, reduced-motion & WebGL guards                                          | Frontend compiles cleanly; UI showcase/unit checks pass           |
| **Phase 4**  | Cinematic Landing Page (8 sections), sticky glassmorphic navigation, Three.js architectural hero, GSAP ScrollTrigger sections, live `/api/public/stats` integration with unavailable fallback                 | Responsive checks & Vitest component tests pass                   |
| **Phase 5**  | 12-table PostgreSQL schema (`supabase/migrations/`), indexes, constraints, triggers, RPCs, strict RLS policies, dev `seed.sql`, `docs/database-schema.md`                                                     | SQL syntax/migration validation & schema review pass              |
| **Phase 6**  | Express + TS backend core (`app.ts`, `server.ts`, Zod env/input validation, Helmet, CORS, rate limiting, Pino logger, centralized error handler, `/health`, `/api/public/stats`, `docs/api-documentation.md`) | Supertest health & public stats tests pass                        |
| **Phase 7**  | Supabase Auth integration, Citizen Register/Login/Reset, Admin protected login & RBAC middleware, frontend `AuthContext` & route guards                                                                       | Auth & RBAC Supertest + frontend route guard tests pass           |
| **Phase 8**  | Citizen Portal layout, dashboard KPIs, overview, notifications, quick actions, profile management (`GET/PATCH /api/citizen/*`)                                                                                | Citizen dashboard API & UI tests pass                             |
| **Phase 9**  | Property registration, verification workflow (`pending`->`verified`/`rejected`), private document upload with MIME/size validation (`POST/GET/PATCH /api/properties/*`)                                       | Property CRUD, ownership isolation & upload validation tests pass |
| **Phase 10** | Configurable Tax Rules & server-side Tax Calculation Engine (`tax_rules`, `tax_assessments`, `tax_assessment_items`, breakdown snapshots)                                                                     | Unit & API tests verify exact paise tax/rebate/penalty math       |
| **Phase 11** | Admin Portal (Citizen/Property/Verification/Rules/Assessments/Dues/Defaulters/Logs/Settings modules), immutable `admin_activity_logs`                                                                         | Admin RBAC, verification approval, & audit log tests pass         |
| **Phase 12** | Razorpay order creation, HMAC signature verification, raw-body webhook handler, idempotent atomic DB settlement, clearly labeled simulated payment mode                                                       | Payment signature, webhook, and duplicate-prevention tests pass   |
| **Phase 13** | Server-side PDF receipt generation (`pdfkit`), receipt viewer/print/download (`GET /api/receipts/:id/download`), in-app notifications                                                                         | PDF binary & receipt authorization tests pass                     |
| **Phase 14** | Admin & Citizen analytics charts (Recharts: monthly/yearly revenue, ward collection, property distribution, trends), CSV/PDF reports export                                                                   | Report endpoint & chart rendering tests pass                      |
| **Phase 15** | Security hardening audit, full Vitest + Supertest suite, Playwright E2E responsive journeys (desktop + mobile)                                                                                                | All unit, API integration, security, and E2E tests pass           |
| **Phase 16** | Production build configs (`vercel.json`, `render.yaml`), env checklists, health checks, `docs/deployment-guide.md`, final verification                                                                        | Clean production builds + complete deployment documentation       |
