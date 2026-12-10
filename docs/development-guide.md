# NIVARA — Development & Supabase Connection Guide

## 1. Local Development Setup

1. Ensure **Node.js >= 20** (tested on Node `v24.21.0`) and **npm >= 10** are installed.
2. From `house-tax-system/`, install workspace dependencies:
   ```bash
   npm install
   ```
3. Copy environment templates:
   - `cp .env.example .env` (optional root reference)
   - `cp frontend/.env.example frontend/.env`
   - `cp backend/.env.example backend/.env`
4. Start both servers concurrently:
   ```bash
   npm run dev
   ```

## 2. Connecting to Supabase

### Option A: Hosted Supabase Project (Recommended)

1. Create a project at [supabase.com](https://supabase.com).
2. Navigate to **Project Settings → API** and collect:
   - **Project URL** -> `SUPABASE_URL` (backend) and `VITE_SUPABASE_URL` (frontend)
   - **anon public key** -> `SUPABASE_ANON_KEY` (backend) and `VITE_SUPABASE_ANON_KEY` (frontend)
   - **service_role secret key** -> `SUPABASE_SERVICE_ROLE_KEY` (**backend only — never expose to frontend**)
3. Link the Supabase CLI when applying Phase 5+ migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

### Option B: Local Supabase Stack (Docker)

1. Ensure Docker Desktop is running.
2. Initialize/start local Supabase services from `house-tax-system/`:
   ```bash
   npx supabase start
   ```
3. Copy the printed local API URL, `anon` key, and `service_role` key into `frontend/.env` and `backend/.env`.

## 3. Code Quality Commands

- `npm run typecheck` — Strict TypeScript check across frontend and backend
- `npm run lint` — ESLint checks across both workspaces
- `npm run test` — Vitest unit and Supertest API tests
- `npm run build` — Production builds for backend (`tsc`) and frontend (`tsc && vite build`)
- `npm run format:check` — Prettier formatting verification
