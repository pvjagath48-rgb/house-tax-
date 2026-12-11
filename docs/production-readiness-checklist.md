# NIVARA — Production Readiness Checklist

## Supabase

| Item | Status | Notes |
|---|---|---|
| Create production project | Pending configuration | Requires Supabase account |
| Apply migrations `0001`–`0007` in order | Pending deployment | Never edit applied migration history |
| Verify RLS for every table | Requires external verification | Test authenticated citizen/admin/service roles |
| Verify storage policies | Requires external verification | Property documents and generated reports |
| Configure database backups/PITR | Pending configuration | Account/plan dependent |
| Configure Auth redirect URLs | Pending configuration | Production domain and password reset URLs |
| Disable public Sign-Up role escalation | Completed | Auth trigger forces citizen role |
| Restrict role updates to super admin | Completed | Migration `0007` |

## Backend Deployment

The repository now deploys the frontend and API together in one Vercel project using Vercel Services; add both frontend build-time values and backend secrets in that project's Environment Variables page.

| Item | Status | Notes |
|---|---|---|
| Set `NODE_ENV=production` | Pending configuration | |
| Set `PORT` | Pending configuration | Platform-specific |
| Set `SUPABASE_URL` | Pending configuration | Secret |
| Set `SUPABASE_ANON_KEY` | Pending configuration | Public key |
| Set `SUPABASE_SERVICE_ROLE_KEY` | Pending configuration | Backend secret only |
| Set exact comma-separated frontend origins | Pending configuration | No wildcard |
| Set `APP_TIMEZONE=Asia/Kolkata` | Completed/default | |
| Set Razorpay credentials | Pending external configuration | Test mode only until live approval |
| Set webhook secret | Pending external configuration | Required for signed webhooks |
| Set `CRON_SECRET` | Pending deployment | Protects Vercel Cron endpoints |
| Confirm transactional notification email is disabled | Completed | In-app notifications remain active; Supabase Auth email is separate |
| Set signed URL TTL | Completed/default | Default 120 seconds |
| Configure request monitoring/error tracking | Not implemented | Recommended: Sentry or equivalent |
| Configure structured log collection | Partially implemented | Pino logs; shipping platform-dependent |
| Configure SSL | Requires hosting configuration | HTTPS required |
| Configure Vercel Cron | Pending deployment | Requires `CRON_SECRET`; schedules run in UTC |

## Razorpay

| Item | Status | Notes |
|---|---|---|
| Test-key integration | Requires external credentials | |
| Server-side order amount | Completed | |
| Signature verification | Completed | |
| Webhook HMAC verification | Completed | |
| Idempotency and duplicate handling | Completed | |
| Live mode | Do not enable automatically | Switch only after account activation and audit |
| Refund operations | Pending live/provider verification | |

## Frontend Deployment

| Item | Status | Notes |
|---|---|---|
| Configure same-origin API route | Completed in code | Frontend uses `/api` by default through Vercel Services |
| Set Supabase URL and keys | Pending configuration | Set backend variables in the single Vercel project; service-role key stays server-side |
| Remove demo statistics fallback | Completed | |
| Configure Vercel SPA rewrites | Completed | Verify `vercel.json` |
| Configure custom domain | Pending configuration | |
| Configure CDN/image optimization | Partial | |

## Operations

| Item | Status | Notes |
|---|---|---|
| Health endpoint | Completed | Checks application and Supabase connectivity |
| Database backup strategy | Pending external setup | |
| Report retention job | Implemented | Default 7 days |
| Notification cleanup job | Implemented | Default 90 days |
| Activity audit logs | Implemented | |
| Security incident/credential rotation procedure | Not implemented | Required operations runbook |
| Production smoke test | Pending deployment | |

## Production Decision

**NIVARA is not yet claimable as production-ready.** Critical external configuration and remote infrastructure verification remain unresolved. The application code may proceed to controlled staging once migrations and credentials are supplied.
