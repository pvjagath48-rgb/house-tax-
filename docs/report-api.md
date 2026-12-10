# NIVARA — Analytics & Reporting API Reference (Phase 11)

All endpoints below require `Authorization: Bearer <admin_jwt>` and enforce `requireAdmin` (`admin` or `super_admin` role). Citizen tokens receive `403 Forbidden`.

## Common Analytics Query Filters

Supported across `/api/admin/analytics/*` and report generation:

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | `YYYY-MM-DD` | Start date in configured timezone (`Asia/Kolkata`) |
| `to` | `YYYY-MM-DD` | End date in configured timezone (`Asia/Kolkata`) |
| `financialYear` | `YYYY-YYYY` | Financial year filter (e.g. `2026-2027`) |
| `month` | `YYYY-MM` or `1..12` | Calendar month filter |
| `quarter` | `Q1 \| Q2 \| Q3 \| Q4` | Financial-year quarter (`Q1` = Apr–Jun) |
| `wardId` | `UUID` | Filter to a specific municipal ward |
| `propertyType` | enum | `residential \| commercial \| industrial \| mixed_use \| vacant_land` |
| `assessmentStatus` | enum | `unpaid \| partially_paid \| paid \| overdue \| cancelled` |
| `paymentStatus` | enum | `created \| pending \| authorized \| verified \| failed \| refunded \| partially_refunded` |
| `timezone` | IANA string | Overrides default `APP_TIMEZONE` (`Asia/Kolkata`) |

## Analytics Endpoints

- `GET /api/admin/analytics/overview` — Returns all 10 KPI metrics, previous-period comparisons (when date/FY filter is active), and timezone/FY metadata.
- `GET /api/admin/analytics/collections?granularity=daily|monthly|yearly` — Returns gross, refunded, and net collection series plus optional previous-period overlay.
- `GET /api/admin/analytics/wards` — Returns ward-level property counts, assessed demand, gross/net collections, refunds, outstanding balance, and efficiency %.
- `GET /api/admin/analytics/properties` — Returns distribution by `propertyType`, `verificationStatus`, and `usageCategory`.
- `GET /api/admin/analytics/payments` — Returns counts and INR totals across `captured`, `pending`, `failed`, `refunded`, and `partially_refunded` states plus payment method breakdown.
- `GET /api/admin/analytics/assessments` — Returns valid assessment count, average assessment amount, cancelled count, status breakdown, and monthly issuance trend.
- `GET /api/admin/analytics/outstanding` — Returns total outstanding dues, `propertiesWithDuesCount`, configurable ageing buckets, ward-wise outstanding breakdown, and top 10 defaulters.

## Report Management Endpoints

- `GET /api/admin/reports/catalog` — Returns metadata for all 13 enterprise report definitions.
- `GET /api/admin/reports` —
  - With `?category=<report_type>&format=json|csv|xlsx|pdf`: Runs direct filtered report preview or export.
  - Without `category` (or `GET /api/admin/reports/jobs`): Returns paginated `report_jobs` history (`page`, `limit`, `reportType`, `status`, `format`).
- `POST /api/admin/reports/generate` — Creates and executes (or queues when `async: true`) a persistent `report_jobs` entry and stores the artifact in private storage.
  - Body: `{ reportType, outputFormat: "pdf" | "xlsx" | "csv" | "json", filters: { ... }, async?: boolean }`
- `GET /api/admin/reports/:id` — Returns status and metadata for a specific report job.
- `GET /api/admin/reports/:id/download?mode=stream|signed-url` — Securely streams the completed file or returns a short-lived signed URL (records `report.download` audit event).
- `DELETE /api/admin/reports/:id` — Deletes the report job and removes its file from private storage (records `report.delete` audit event).
