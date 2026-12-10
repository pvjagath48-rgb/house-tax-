# Vercel Backend Deployment

The backend is an Express application deployed as a Vercel Node.js Function. Create a Vercel project from this repository and set its **Root Directory** to `backend`; Vercel detects `backend/src/index.ts` as the Express entry point, while `backend/vercel.json` defines the scheduled jobs. Deploy the frontend as a separate Vercel project with its root directory set to `frontend`.

## Backend environment

Set these values in the Vercel backend project's environment settings:

- `NODE_ENV=production`
- `FRONTEND_URL` to the exact frontend origin (or comma-separated allowed origins)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `RAZORPAY_MODE`
- `CRON_SECRET` as a high-entropy secret shared with Vercel Cron
- `APP_BASE_URL` to the public frontend URL

Do not configure `RESEND_API_KEY`; transactional notification email is disabled. Supabase Auth email settings are managed independently in Supabase. Set the frontend's `VITE_API_URL` to the backend deployment's `/api` base URL.

## Cron and serverless behavior

Vercel Cron sends UTC `GET` requests to `/api/cron/tax-reminders`, `/api/cron/notification-cleanup`, and `/api/cron/report-cleanup`. The configured schedules correspond to 08:00, 02:30, and 03:00 in Asia/Kolkata respectively. Each endpoint rejects requests unless the `Authorization: Bearer $CRON_SECRET` header matches the configured secret. `CRON_SECRET` must be available in the Vercel deployment environment.

Serverless instances do not keep `node-cron` timers alive, so production scheduled work is handled by Vercel Cron. Local development continues to use the in-process scheduler. Job locks in Supabase prevent overlapping invocations.

After deployment, run the Supabase migrations through `0008`, verify `/api/health`, confirm all three scheduled functions are configured, and test the Razorpay webhook URL against the deployed API.
