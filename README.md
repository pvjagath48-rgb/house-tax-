# NIVARA — Digital Property Tax Management System

> _"Smarter Properties. Transparent Taxation. Digital Governance."_

NIVARA is a centralized municipal property tax collection and management platform engineered with a modern React + Vite + TypeScript frontend, an Express.js + TypeScript REST API backend, Supabase PostgreSQL + Auth + Storage, and Razorpay payment integration.

## Technology Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, GSAP, Framer Motion, Three.js / React Three Fiber, Recharts, Lucide React, Supabase JS
- **Backend:** Node.js, Express.js, TypeScript, Zod, Helmet, CORS, Express Rate Limit, Pino, Supabase JS
- **Database & Auth:** Supabase PostgreSQL, Row Level Security (RLS), Supabase Auth
- **Payments:** Razorpay (Order API, HMAC signature & webhook verification, labeled dev simulation mode)
- **Testing & Tooling:** Vitest, Supertest, React Testing Library, Playwright (Phase 15), ESLint, Prettier

## Prerequisites

- **Node.js:** v20+ (verified on v24.21.0)
- **npm:** v10+ (verified on v11.19.0)
- **Supabase Account** (or Docker Desktop for local Supabase CLI)
- **Razorpay Test/Live Keys** (for Phase 12 payment gateway testing)

## Installation

```bash
cd house-tax-system
npm install
```

## Environment Setup

Copy the example environment templates and populate values when configuring external services:

```bash
cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env
```

- **Frontend (`frontend/.env`):** `VITE_API_URL` (optional in production; defaults to same-origin `/api`), `VITE_RAZORPAY_KEY_ID` (optional)
- **Backend (`backend/.env`):** `PORT`, `NODE_ENV`, `FRONTEND_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`

> **Security Note:** Never place `SUPABASE_SERVICE_ROLE_KEY` or `RAZORPAY_KEY_SECRET` in `frontend/.env`, and never commit `.env` files to Git.

### Demo data

The backend includes an idempotent demonstration-data seeder for presentations and QA. Review the script first, then run it with a service-role environment:

```bash
cd backend
DEMO_SEED_CONFIRM=true npm run seed:demo
```

It creates the clearly labeled citizen accounts `rahul.demo@example.com`, `ananya.demo@example.com`, `arjun.demo@example.com`, `priya.demo@example.com`, and `kiran.demo@example.com`, along with each citizen's demo properties and assessments. Set `DEMO_CITIZEN_PASSWORD` at runtime to choose their shared password; the password is not stored in source. The seeder refuses to modify an existing account unless it is already marked as a demo citizen and can authenticate with that password.

On PowerShell, set `$env:DEMO_SEED_CONFIRM = 'true'` and `$env:DEMO_CITIZEN_PASSWORD` before running the command. Production additionally requires `DEMO_SEED_ALLOW_PRODUCTION=true`.

## Development Commands

Run from `house-tax-system/`:

| Command                | Description                                                    |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Run both backend (`:5000`) and frontend (`:5173`) concurrently |
| `npm run dev:frontend` | Start Vite frontend dev server only                            |
| `npm run dev:backend`  | Start Express backend with `tsx watch` only                    |
| `npm run build`        | Build backend and frontend for production                      |
| `npm run typecheck`    | Run TypeScript type checks across both workspaces              |
| `npm run lint`         | Run ESLint across both workspaces                              |
| `npm run test`         | Run Vitest suites across backend and frontend                  |
| `npm run format:check` | Check formatting with Prettier                                 |

## Project Structure

```text
house-tax-system/
├── frontend/          # React + Vite + TypeScript client
├── backend/           # Express + TypeScript REST API
├── supabase/          # Supabase config, migrations (Phase 5), seed
├── docs/              # Architecture, DB schema, API & dev documentation
├── .env.example
├── .gitignore
├── .editorconfig
├── .prettierrc
└── package.json
```

See [docs/development-guide.md](docs/development-guide.md) for Supabase connection instructions and [docs/architecture.md](docs/architecture.md) for the full system blueprint.

For deployment, import the repository root as one Vercel project with the **Services** framework preset. The root `vercel.json` routes the frontend and API under one domain; see [docs/vercel-backend-deployment.md](docs/vercel-backend-deployment.md) for configuration and environment variables.
