# NIVARA — Enterprise Report Generation & Storage (Phase 11)

## Report Management Centre (`/admin/reports`)

Administrators can preview, schedule, archive, and download **13 municipal and financial reports**:

1. `property_register` — Property Register Report
2. `citizen_register` — Citizen Register Report
3. `property_verification` — Property Verification Report
4. `tax_assessment` — Tax Assessment Report
5. `payment_collection` — Payment Collection Report
6. `refund_report` — Refund Report
7. `outstanding_dues` — Outstanding Dues Report
8. `defaulters` — Defaulters Report
9. `ward_wise_collection` — Ward-wise Collection Report
10. `monthly_collection` — Monthly Collection Report
11. `yearly_financial` — Yearly Financial Report
12. `property_distribution` — Property Distribution Report
13. `payment_reconciliation` — Payment Reconciliation Report

## Supported Export Formats

Implementation: `backend/src/services/reportRenderer.ts` and `backend/src/services/report.service.ts`.

### 1. PDF (`pdfkit`)
- Landscape A4 layout with dark emerald NIVARA header (`#050706` + `#00E58A`) and clean light/white printable body (`#FFFFFF` + `#111827`).
- Displays report title, description, active filters, financial year, generation timestamp (`APP_TIMEZONE`), summary metric cards, proportional non-clipped columns, right-aligned INR currency columns, automatic repeating table headers on page breaks, and `Page X of Y` footer pagination.
- Includes non-governmental project platform disclaimer footer; contains no government seals or emblems.

### 2. Excel (`exceljs` `.xlsx`)
- Styled `Report` worksheet with frozen header row, title/filter metadata block, `INR #,##0.00` currency formatting, auto-fitted column widths, and formula sanitization.
- Dedicated `Summary` worksheet containing KPI summary metrics and record totals.

### 3. CSV (`.csv`)
- RFC-4180 compliant quoting/escaping (`"`, `,`, `\n`, `\r`).
- **CSV Formula Injection Prevention**: Any string cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` (including leading whitespace before trigger characters) is prefixed with `'` before serialization.

### 4. JSON (`.json`)
- Structured payload including report metadata, applied filters, summary metrics, and rows.

## Private Storage, Security & Retention

- Generated report jobs are persisted in `public.report_jobs` (`queued` -> `processing` -> `completed` | `failed`).
- Output artifacts are stored in the private Supabase Storage bucket `admin-reports` (`public = false`, max 50 MiB).
- Downloads require `authenticateUser` + `requireAdmin`, verify job status and expiration, and support:
  - Authenticated binary streaming (`?mode=stream`) with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
  - Short-lived signed URLs (`?mode=signed-url`, TTL controlled by `SIGNED_URL_TTL_SECONDS`, default 120s).
- Every `report.generate`, `report.direct_export`, `report.download`, and `report.delete` action is recorded in `admin_activity_logs`.
- Export row ceiling enforced via `REPORT_MAX_ROWS` (default `5000`).
- Retention policy (`REPORT_RETENTION_DAYS`, default `7` days) enforced by `backend/src/jobs/report-cleanup.job.ts` running daily at `03:00`.
