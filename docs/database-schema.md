# NIVARA — Database Schema Reference

> **Location:** `supabase/migrations/0001_nivara_schema.sql`, `supabase/migrations/0002_rls_and_functions.sql`

## Normalized Tables (12)

1. **`wards`** — Municipal wards and zones (`id`, `code`, `name`, `zone`, `is_active`).
2. **`profiles`** — Citizen and administrator profiles linked to `auth.users(id)` (`role` constrained to `'citizen' | 'admin' | 'super_admin'`).
3. **`properties`** — Registered properties (`property_number`, `owner_id`, `ward_id`, `property_type`, `usage_category`, `built_up_area_sqft`, `land_area_sqft`, `construction_year`, `floors`, `verification_status`, `rejection_reason`, `is_archived`).
4. **`property_documents`** — Metadata for private Supabase Storage documents (`property_id`, `uploaded_by`, `document_type`, `storage_path`, `mime_type`, `file_size_bytes <= 5MB`).
5. **`tax_rules`** — Configurable versioned tax calculation rules (`calculation_method` in `'area_rate' | 'fixed_flat' | 'hybrid'`, rates, rebate %, penalty %, effective dates, `version`).
6. **`tax_assessments`** — Immutable assessment bills (`tax_rule_id`, `rule_version`, `calculation_inputs`, `rule_snapshot`, `NUMERIC(14,2)` monetary totals, partial unique index preventing duplicate active assessments per `(property_id, financial_year)`).
7. **`tax_assessment_items`** — Line-item breakdown (`charge`, `rebate`, `penalty`).
8. **`payments`** — Payment orders & verified transactions (`idempotency_key`, `provider` in `'razorpay' | 'simulated'`, `is_simulated`, `gateway_order_id`, `gateway_payment_id`, `status`).
9. **`receipts`** — Verified payment receipt records (`receipt_number`, `payment_id`, `is_simulated`, `receipt_snapshot`).
10. **`notifications`** — User-scoped activity notifications.
11. **`admin_activity_logs`** — Immutable administrative audit trail.
12. **`system_settings`** — Key/value platform configuration.

## Security & Transactional Highlights

- **Trusted Role Assignment:** `public.handle_new_user()` trigger forces `role = 'citizen'` on all new `auth.users` registrations regardless of client-submitted metadata.
- **Role Escalation Guard:** `public.guard_profile_role_change()` blocks non-admin profile role mutations at the database layer.
- **Row Level Security:** Enabled on all 12 tables; citizens can only access their own profiles, properties, documents, assessments, payments, receipts, and notifications.
- **Atomic Settlement RPC:** `public.finalize_verified_payment(...)` locks the payment and assessment rows (`FOR UPDATE`), verifies balances, updates payment & assessment totals, and creates the receipt in one atomic database transaction.
- **Private Document Bucket:** `property-documents` (`public = false`, `5 MiB` max, `PDF/JPEG/PNG` only).
