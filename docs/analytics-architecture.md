# NIVARA — Analytics Architecture (Phase 11)

## Overview

The NIVARA Phase 11 Analytics Engine provides executive revenue intelligence, property portfolio analytics, payment distribution breakdowns, and overdue ageing cohorts at `/admin/analytics` backed by `/api/admin/analytics/*`.

## System Flow

```
Admin Browser (/admin/analytics)
   │  TanStack Query + AnalyticsFilterBar
   ▼
Express API (/api/admin/analytics/*)
   │  authenticateUser + requireAdmin + Zod validation
   ▼
analyticsController -> analyticsService -> financialCalculations + dateRange
   │
   ▼
analyticsRepository.loadAnalyticsDataset (Supabase Service Role Client)
   │
   ▼
PostgreSQL (wards, profiles, properties, tax_assessments, payments, payment_refunds)
```

## Database Additions (`supabase/migrations/0006_analytics_and_reports.sql`)

- **`payments` extensions**:
  - Added `refunded_amount NUMERIC(14,2) NOT NULL DEFAULT 0`.
  - Extended `payments_status_check` to include `'authorized'` and `'partially_refunded'`.
- **`payment_refunds` table**:
  - Tracks individual partial/full refunds (`payment_id`, `assessment_id`, `amount`, `status IN ('pending', 'processed', 'failed')`, `refund_reference`, `reason`, `processed_at`).
  - Protected by Row Level Security (`Admins can view payment refunds`).
- **`report_jobs` table**:
  - Tracks queued, processing, completed, and failed report artifacts (`report_type`, `requested_by`, `filters`, `output_format`, `status`, `file_path`, `file_name`, `mime_type`, `file_size_bytes`, `record_count`, `error_message`, `created_at`, `completed_at`, `expires_at`).
  - Protected by RLS (`Admins can manage report jobs`).
- **Performance Indexes**:
  - `idx_properties_type_status` on `properties (property_type, verification_status, ward_id) WHERE is_archived = FALSE`
  - `idx_assessments_fy_status_due` on `tax_assessments (financial_year, status, due_date)`
  - `idx_payments_status_verified` on `payments (status, verified_at DESC)`
  - `idx_payment_refunds_payment` on `payment_refunds (payment_id, status)`
  - `idx_payment_refunds_processed` on `payment_refunds (status, processed_at DESC)`
  - `idx_report_jobs_requested` on `report_jobs (requested_by, created_at DESC)`
  - `idx_report_jobs_expires` on `report_jobs (status, expires_at)`

## Timezone & Financial Year Configuration

Configurable via environment variables (`backend/src/config/env.ts`):

- `APP_TIMEZONE` (default: `Asia/Kolkata`)
- `FINANCIAL_YEAR_START_MONTH` (default: `4` — April)
- `FINANCIAL_YEAR_START_DAY` (default: `1` — 1st of month)
- `AGEING_BUCKET_1_MAX_DAYS` (default: `30`)
- `AGEING_BUCKET_2_MAX_DAYS` (default: `60`)
- `AGEING_BUCKET_3_MAX_DAYS` (default: `90`)

Local date boundaries (e.g., `2026-04-01 00:00:00 IST` to `2026-04-01 23:59:59.999 IST`) are converted deterministically to UTC ISO instants via `localDateBoundaryToUtcIso` using `Intl.DateTimeFormat`.

## Frontend Visualizations (`/admin/analytics`)

Built with Recharts, Lucide icons, Framer Motion, and NIVARA's dark emerald palette (`#050706`, `#101714`, `#151D19`, `#00E58A`, `#00A86B`, `#F5F7F5`, `#929B96`):

1. **10 Executive KPI Cards**: Registered Properties, Verified Properties, Pending Properties, Total Assessed Tax, Gross Payment Collections, Total Refunds, Net Collections, Outstanding Tax Balance, Collection Efficiency, and Registered Citizens — with real period-over-period comparisons only when a time window is active.
2. **Collection Trend**: Daily, Monthly, and Yearly granularity switcher with Gross, Net, and Previous Period overlay.
3. **Ward-wise Collection**: Grouped bar chart of Assessed, Net Collected, and Outstanding amounts per ward.
4. **Property Distribution**: Donut chart across property categories.
5. **Payment Status**: Distribution across captured, pending/created/authorized, failed, refunded, and partially refunded payments.
6. **Property Verification**: Horizontal bar chart of approved, pending, and rejected properties.
7. **Outstanding Dues & Ageing**: Configurable ageing brackets (`Not Yet Due`, `1-30`, `31-60`, `61-90`, `90+` days) and count of properties with dues.
8. **Tax Assessment Analysis**: Total assessments, average assessment amount, and monthly issuance trend.
