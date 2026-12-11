# Vercel Deployment

The repository is a monorepo with a React/Vite frontend and an Express API. Deploy both together as **one Vercel project using Vercel Services**. The root `vercel.json` builds each workspace as a service and routes `/api/*` to Express; all other paths go to the frontend. Both services share one deployment URL and one Vercel Environment Variables page.

## Vercel project setup

1. Import `https://github.com/pvjagath48-rgb/house-tax-.git` into Vercel.
2. Set the project's Root Directory to the repository root.
3. Set Framework Preset to **Services**.
4. Keep the production branch set to `main`.

The repository's `vercel.json` defines the service roots, framework settings, route map, function duration, and scheduled jobs. Do not set a separate project root to `frontend/` or `backend/`.

## Environment variables

Add these in the single project's Vercel Settings → Environment Variables. Keep secret values in Vercel only.

Required for Supabase-backed API operations:

- `SUPABASE_URL` — `https://zormtuvyjrkweiuswtnc.supabase.co`
- `SUPABASE_ANON_KEY` — Supabase publishable/anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase secret/service-role key; backend only
- `CRON_SECRET` — a high-entropy secret used to authorize scheduled jobs

Recommended:

- `NODE_ENV=production`
- `FRONTEND_URL` — production Vercel URL, or comma-separated allowed origins if using a custom domain
- `APP_BASE_URL` — production Vercel URL, used in generated links
- `RAZORPAY_MODE=test`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` when Razorpay is configured

The frontend calls the API at `/api` on the same domain by default. `VITE_API_URL` is optional; set it to `/api` only if overriding that default. Browser Supabase variables are not required because the frontend accesses Supabase through the API.

## Supabase and scheduled jobs

Apply migrations `0001` through `0008` to the target Supabase project before enabling real usage. Configure Supabase Auth's site URL and redirect URLs with the production Vercel URL. The three Vercel Cron schedules are declared in the root `vercel.json`; all cron routes require `CRON_SECRET`.

Deployments from pushes to `main` build the frontend and API together. After changing Vercel Environment Variables, redeploy so the build and server functions receive the new values.
