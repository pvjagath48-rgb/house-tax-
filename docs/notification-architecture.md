# NIVARA — Notification & Communication Architecture (Phase 10)

## Overview

Application events flow through a centralized, non-blocking **Communication Engine** (`backend/src/services/communication.service.ts`) backed by Supabase PostgreSQL:

```text
Application Event / Cron Job
        │
        ▼
CommunicationService.dispatchEvent()
        ├──► In-App Notification (public.notifications + dedupe_key)
        └──► Legacy email delivery record (disabled; no external provider)
```

## Non-Blocking Design

Transactional notification email is disabled. Notices remain available in-app, and legacy email delivery records are retained for audit/history. Supabase Auth verification and password-recovery emails are configured separately in Supabase.

## Notification Categories

- `account` (essential welcome, email verification, password reset — always active)
- `property` (registration, approval, rejection, admin submission notice)
- `assessment` (annual tax assessment generation)
- `payment` (verified settlement confirmation, payment failures, receipt readiness)
- `reminder` (upcoming due date, due today, overdue assessments)
- `system` (administrative announcements)

## Scheduled Background Jobs (`backend/src/jobs/`)

- **`tax-reminder.job.ts` (`0 8 * * *`):** Evaluates non-cancelled assessments with `outstanding_amount > 0` using `TAX_REMINDER_UPCOMING_DAYS` and dispatches deduplicated upcoming, due-today, and overdue notices while respecting `system_settings.remindersEnabled`.
- **`notification-cleanup.job.ts` (`30 2 * * *`):** Removes read in-app notifications older than `NOTIFICATION_RETENTION_DAYS` (default 90 days).
- **Vercel Cron:** `backend/vercel.json` invokes tax reminders and both cleanup jobs through `/api/cron/*` on the Asia/Kolkata schedule. Each route requires `Authorization: Bearer $CRON_SECRET`; configure this environment variable in Vercel.

### Multi-Instance Coordination & Future Scaling

All scheduled jobs acquire a lease row in `public.job_locks` (`locked_until`) before running so duplicate cron invocations cannot execute overlapping jobs. Local development uses `node-cron`; Vercel uses scheduled function requests because serverless instances do not keep background timers alive.
