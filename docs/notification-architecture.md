# NIVARA — Notification & Communication Architecture (Phase 10)

## Overview

Application events flow through a centralized, non-blocking **Communication Engine** (`backend/src/services/communication.service.ts`) backed by Supabase PostgreSQL:

```text
Application Event / Cron Job
        │
        ▼
CommunicationService.dispatchEvent()
        ├──► In-App Notification (public.notifications + dedupe_key)
        ├──► Preference Check (public.notification_preferences)
        ├──► Email Template Renderer (backend/src/services/emailTemplates.ts)
        └──► EmailProvider (Resend API in prod / dev_log in dev)
                    │
                    ▼
        public.notification_deliveries (queued / sent / retrying / permanently_failed)
```

## Non-Blocking Design

Email provider availability or transient SMTP/API timeouts **never block** citizen registrations, property approvals, tax assessments, or Razorpay payment verifications. Failures record structured error categories (`provider_unavailable`, `rate_limited`, `invalid_recipient`, `unknown`) and schedule exponential backoff retries.

## Notification Categories

- `account` (essential welcome, email verification, password reset — always active)
- `property` (registration, approval, rejection, admin submission notice)
- `assessment` (annual tax assessment generation)
- `payment` (verified settlement confirmation, payment failures, receipt readiness)
- `reminder` (upcoming due date, due today, overdue assessments)
- `system` (administrative announcements)

## Scheduled Background Jobs (`backend/src/jobs/`)

- **`tax-reminder.job.ts` (`0 8 * * *`):** Evaluates non-cancelled assessments with `outstanding_amount > 0` using `TAX_REMINDER_UPCOMING_DAYS` and dispatches deduplicated upcoming, due-today, and overdue notices while respecting `system_settings.remindersEnabled`.
- **`email-retry.job.ts` (`*/5 * * * *`):** Picks up deliveries with `delivery_status` in `['retrying', 'failed']` whose `next_retry_at <= NOW()` and retries them up to `max_retries` (exponential delays: 5 min, 10 min, 20 min).
- **`notification-cleanup.job.ts` (`30 2 * * *`):** Removes read in-app notifications older than `NOTIFICATION_RETENTION_DAYS` (default 90 days).

### Multi-Instance Coordination & Future Scaling

All scheduled jobs acquire a lease row in `public.job_locks` (`locked_until`) before running so multi-instance deployments (e.g., Render autoscaling) cannot execute overlapping jobs. For higher scale beyond `node-cron`, extract `communicationService.attemptDeliveryRetry` and reminder dispatch into a dedicated queue worker (e.g., BullMQ + Redis or Supabase Queues / pgmq).
