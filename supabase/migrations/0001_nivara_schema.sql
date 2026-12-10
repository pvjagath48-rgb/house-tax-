-- NIVARA — Digital Property Tax Management System
-- Migration 0001: Core Normalized PostgreSQL Schema, Constraints, and Indexes

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Municipal Wards
CREATE TABLE IF NOT EXISTS public.wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  zone TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Citizen & Admin Profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin', 'super_admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Properties
CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_number TEXT NOT NULL UNIQUE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  ward_id UUID NOT NULL REFERENCES public.wards(id) ON DELETE RESTRICT,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  property_type TEXT NOT NULL CHECK (property_type IN ('residential', 'commercial', 'industrial', 'mixed_use', 'vacant_land')),
  usage_category TEXT NOT NULL CHECK (usage_category IN ('self_occupied', 'rented', 'commercial', 'institutional')),
  built_up_area_sqft NUMERIC(12, 2) NOT NULL CHECK (built_up_area_sqft >= 0),
  land_area_sqft NUMERIC(12, 2) NOT NULL CHECK (land_area_sqft >= 0),
  construction_year INTEGER NOT NULL CHECK (construction_year BETWEEN 1800 AND 2100),
  floors INTEGER NOT NULL DEFAULT 1 CHECK (floors >= 1),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Property Documents (metadata for private Supabase Storage objects)
CREATE TABLE IF NOT EXISTS public.property_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  document_type TEXT NOT NULL CHECK (document_type IN ('ownership_deed', 'tax_history', 'building_plan', 'identity_proof', 'other')),
  original_filename TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Configurable Tax Rules
CREATE TABLE IF NOT EXISTS public.tax_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  ward_id UUID REFERENCES public.wards(id) ON DELETE RESTRICT,
  property_type TEXT NOT NULL CHECK (property_type IN ('residential', 'commercial', 'industrial', 'mixed_use', 'vacant_land')),
  usage_category TEXT NOT NULL CHECK (usage_category IN ('self_occupied', 'rented', 'commercial', 'institutional')),
  calculation_method TEXT NOT NULL CHECK (calculation_method IN ('area_rate', 'fixed_flat', 'hybrid')),
  base_rate_per_sqft NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (base_rate_per_sqft >= 0),
  land_rate_per_sqft NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (land_rate_per_sqft >= 0),
  fixed_charge NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (fixed_charge >= 0),
  rebate_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (rebate_percent >= 0 AND rebate_percent <= 100),
  penalty_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (penalty_percent >= 0 AND penalty_percent <= 100),
  effective_from DATE NOT NULL,
  effective_to DATE,
  due_date_days INTEGER NOT NULL DEFAULT 90 CHECK (due_date_days >= 1),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tax_rules_dates CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

-- 6. Tax Assessments
CREATE TABLE IF NOT EXISTS public.tax_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_number TEXT NOT NULL UNIQUE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  tax_rule_id UUID NOT NULL REFERENCES public.tax_rules(id) ON DELETE RESTRICT,
  rule_version INTEGER NOT NULL CHECK (rule_version >= 1),
  financial_year TEXT NOT NULL,
  calculation_inputs JSONB NOT NULL,
  rule_snapshot JSONB NOT NULL,
  taxable_value NUMERIC(14, 2) NOT NULL CHECK (taxable_value >= 0),
  base_tax NUMERIC(14, 2) NOT NULL CHECK (base_tax >= 0),
  rebate_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (rebate_amount >= 0),
  penalty_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (penalty_amount >= 0),
  total_payable NUMERIC(14, 2) NOT NULL CHECK (total_payable >= 0),
  amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  outstanding_amount NUMERIC(14, 2) NOT NULL CHECK (outstanding_amount >= 0),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_assessment_per_year
  ON public.tax_assessments (property_id, financial_year)
  WHERE status <> 'cancelled';

-- 7. Tax Assessment Line Items
CREATE TABLE IF NOT EXISTS public.tax_assessment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.tax_assessments(id) ON DELETE CASCADE,
  item_code TEXT NOT NULL,
  label TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  item_type TEXT NOT NULL CHECK (item_type IN ('charge', 'rebate', 'penalty')),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.tax_assessments(id) ON DELETE RESTRICT,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'simulated')),
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  gateway_order_id TEXT NOT NULL UNIQUE,
  gateway_payment_id TEXT UNIQUE,
  gateway_signature TEXT,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'pending', 'verified', 'failed', 'refunded')),
  payment_method TEXT,
  failure_reason TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Receipts
CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE,
  payment_id UUID NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  assessment_id UUID NOT NULL REFERENCES public.tax_assessments(id) ON DELETE RESTRICT,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  financial_year TEXT NOT NULL,
  amount_paid NUMERIC(14, 2) NOT NULL CHECK (amount_paid > 0),
  payment_date TIMESTAMPTZ NOT NULL,
  payment_reference TEXT NOT NULL,
  transaction_status TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  receipt_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Admin Activity Logs
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. System Settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_properties_owner ON public.properties (owner_id);
CREATE INDEX IF NOT EXISTS idx_properties_ward ON public.properties (ward_id);
CREATE INDEX IF NOT EXISTS idx_properties_status ON public.properties (verification_status) WHERE is_archived = FALSE;
CREATE INDEX IF NOT EXISTS idx_property_docs_property ON public.property_documents (property_id);
CREATE INDEX IF NOT EXISTS idx_tax_rules_lookup ON public.tax_rules (property_type, usage_category, is_active, effective_from);
CREATE INDEX IF NOT EXISTS idx_assessments_owner ON public.tax_assessments (owner_id, status);
CREATE INDEX IF NOT EXISTS idx_assessments_property ON public.tax_assessments (property_id);
CREATE INDEX IF NOT EXISTS idx_payments_citizen ON public.payments (citizen_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_assessment ON public.payments (assessment_id, status);
CREATE INDEX IF NOT EXISTS idx_receipts_citizen ON public.receipts (citizen_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_actor ON public.admin_activity_logs (actor_id, created_at DESC);

-- Triggers for updated_at
CREATE TRIGGER trg_wards_updated_at BEFORE UPDATE ON public.wards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_properties_updated_at BEFORE UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tax_rules_updated_at BEFORE UPDATE ON public.tax_rules FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_assessments_updated_at BEFORE UPDATE ON public.tax_assessments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
