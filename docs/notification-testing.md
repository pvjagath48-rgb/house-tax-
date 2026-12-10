# NIVARA — Notification & Communication Testing Guide

## Running Automated Communication Tests

Backend suite (uses mocked Supabase gateway and injected `EmailTransportClient` — never sends live emails):

```bash
npm --workspace=backend run test
```

Frontend suite (uses mocked `fetch` responses for Citizen Notification Preferences, Admin Communication Centre, and Template Studio):

```bash
npm --workspace=frontend run test
```

## Covered Verification Scenarios

- **Template Rendering & Security:** All 12 NIVARA HTML/plain-text templates render safely with HTML entity escaping and header newline stripping.
- **Workflow Events:** Registration (`welcome`), property registration (citizen + admin alert), approval, rejection (including reason), tax assessment issuance, verified payment confirmation, and receipt availability.
- **Deduplication:** Identical `dedupeKey` values suppress duplicate in-app alerts and duplicate email delivery rows.
- **Retry & Dead-Letter Handling:** Transient provider errors enter `retrying` state with exponential backoff and recover via `runEmailRetryJob()`; permanent invalid recipient failures (`422`) transition immediately to `permanently_failed` and block retries.
- **Preferences:** Opting out of optional categories (`email_property_updates`, `email_tax_reminders`, `email_announcements`) suppresses email delivery while retaining essential `account` notices.
- **Distributed Job Locks:** Simultaneous calls to `runTaxReminderJob()` with held `job_locks` skip execution cleanly to prevent duplicate multi-instance sends.
- **Governance Security:** Citizen announcement attempts receive HTTP 403; large-audience broadcasts require explicit `confirmLargeAudience: true` confirmation.
