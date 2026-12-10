# NIVARA — Testing Guide (Analytics & Reporting)

## Running Automated Tests

From the repository root (`d:\house tax`):

```bash
# Run all backend and frontend tests
npm test

# Run backend tests only
npm --workspace=backend run test

# Run frontend tests only
npm --workspace=frontend run test

# Typecheck, lint, and build
npm run typecheck
npm run lint
npm run build
```

## Phase 11 Test Coverage

### Backend (`backend/tests/analytics-reports.test.ts`)
- **Financial Calculation Accuracy**:
  - Verified/captured payments counted accurately in integer paise.
  - `pending`, `created`, `authorized`, and `failed` payments excluded from collections.
  - Multiple partial payments summed without double-counting.
  - Partial and full refunds (`payment_refunds` `status = 'processed'` and `payments.status = 'refunded'`) deducted accurately, while `pending` and `failed` refunds are ignored.
  - Cancelled assessments excluded from Assessed Tax and Outstanding Balance.
  - Collection efficiency computed as `(netCollections / assessedTax) * 100`.
- **Timezone & Financial Year Boundaries**:
  - Verifies `Asia/Kolkata` boundary at `2026-03-31T18:29:59.000Z` (`2026-03-31 23:59:59 IST`, FY `2025-2026`) vs `2026-03-31T18:30:00.000Z` (`2026-04-01 00:00:00 IST`, FY `2026-2027`).
  - Validates rejection of inverted date ranges (`from > to`).
- **Empty Datasets & Aggregations**:
  - Verifies zero-state KPIs, ward-wise aggregation, daily/monthly/yearly collection series, property/payment/assessment breakdowns, and ageing buckets.
- **Exports & Security**:
  - CSV special character escaping and formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - XLSX binary workbook generation (`PK` signature).
  - PDF document generation (`%PDF-` signature) across multi-page datasets.
  - All 13 report categories execution and `payment_reconciliation` parity check against `/api/admin/analytics/overview`.
  - RBAC enforcement (`403` for citizens, `401` for unauthenticated callers), audit logging (`report.generate`, `report.download`), expired report rejection (`REPORT_EXPIRED`), and automated cleanup (`cleanupExpiredReports`).

### Frontend (`frontend/src/pages/admin/AnalyticsReports.test.tsx`)
- Blocks citizen accounts from `/admin/analytics` via `ProtectedRoute`.
- Renders all 10 KPI cards, applies & resets filters, renders removable filter indicators, and switches collection trend granularity.
- Renders all 13 report templates on `/admin/reports`, triggers persistent report job generation, and verifies secure report download from history.
