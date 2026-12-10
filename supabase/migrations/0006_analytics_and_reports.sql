-- NIVARA — Digital Property Tax Management System
-- Migration 0006: Phase 11 Analytics Indexes, Payment Refunds & Report Jobs

-- 1. Extend payments status & refunded_amount for partial/full refund accounting
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(14, 2) NOT NULL DEFAULT 0
    CHECK (refunded_amount >= 0);

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_status_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_status_check
    CHECK (status IN ('created', 'pending', 'authorized', 'verified', 'failed', 'refunded', 'partially_refunded'));

-- 2. Payment Refunds ledger (supports partial, full, pending, processed, failed refunds)
CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  assessment_id UUID NOT NULL REFERENCES public.tax_assessments(id) ON DELETE RESTRICT,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  refund_reference TEXT UNIQUE,
  reason TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_payment_refunds_updated_at ON public.payment_refunds;
CREATE TRIGGER trg_payment_refunds_updated_at
  BEFORE UPDATE ON public.payment_refunds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Report Jobs & Download History
CREATE TABLE IF NOT EXISTS public.report_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type TEXT NOT NULL,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  filters JSONB NOT NULL DEFAULT '{}'::JSONB,
  output_format TEXT NOT NULL CHECK (output_format IN ('csv', 'xlsx', 'pdf', 'json')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  file_path TEXT,
  file_name TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  record_count INTEGER NOT NULL DEFAULT 0 CHECK (record_count >= 0),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ
);

-- 4. Analytics & Reporting Indexes
CREATE INDEX IF NOT EXISTS idx_properties_type_status
  ON public.properties (property_type, verification_status, ward_id)
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_assessments_fy_status_due
  ON public.tax_assessments (financial_year, status, due_date);

CREATE INDEX IF NOT EXISTS idx_payments_status_verified
  ON public.payments (status, verified_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_refunds_payment
  ON public.payment_refunds (payment_id, status);

CREATE INDEX IF NOT EXISTS idx_payment_refunds_processed
  ON public.payment_refunds (status, processed_at DESC);

CREATE INDEX IF NOT EXISTS idx_report_jobs_requested
  ON public.report_jobs (requested_by, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_report_jobs_expires
  ON public.report_jobs (status, expires_at);

-- 5. RLS Policies (strict admin-only access)
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view payment refunds" ON public.payment_refunds;
CREATE POLICY "Admins can view payment refunds"
  ON public.payment_refunds FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage report jobs" ON public.report_jobs;
CREATE POLICY "Admins can manage report jobs"
  ON public.report_jobs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Private Storage Bucket for Generated Reports (50 MiB max)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'admin-reports',
  'admin-reports',
  FALSE,
  52428800,
  ARRAY[
    'text/csv',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/json'
  ]
)
ON CONFLICT (id) DO NOTHING;
