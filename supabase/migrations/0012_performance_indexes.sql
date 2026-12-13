-- NIVARA — Phase 13: query performance indexes for citizen portal, admin console, and analytics

CREATE INDEX IF NOT EXISTS idx_properties_active_verification_created
  ON public.properties (verification_status, created_at DESC)
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_assessments_owner_status_created
  ON public.tax_assessments (owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_assessments_property_year
  ON public.tax_assessments (property_id, financial_year);

CREATE INDEX IF NOT EXISTS idx_payments_citizen_created
  ON public.payments (citizen_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_receipts_citizen_created
  ON public.receipts (citizen_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, is_read)
  WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_tax_rules_active_lookup
  ON public.tax_rules (is_active, property_type, usage_category, effective_from DESC);
