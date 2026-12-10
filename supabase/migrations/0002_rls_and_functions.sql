-- NIVARA — Digital Property Tax Management System
-- Migration 0002: Trusted Auth Trigger, RLS Policies, Storage Bucket, and Transactional RPCs

-- Force new public registrations to always receive 'citizen' role regardless of client metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, address, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), 'Citizen User'),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'address'), ''),
    'citizen'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Role helper for RLS policies
CREATE OR REPLACE FUNCTION public.is_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = uid
      AND is_active = TRUE
      AND role IN ('admin', 'super_admin')
  );
$$;

-- Prevent profile role escalation by non-super-admins on UPDATE
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Insufficient privilege to modify account role';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role ON public.profiles;
CREATE TRIGGER trg_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_change();

-- Enable Row Level Security on all 12 tables
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_assessment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Wards: readable by authenticated users, writable by admins
CREATE POLICY wards_read_authenticated ON public.wards FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY wards_admin_write ON public.wards FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles: own profile or admin
CREATE POLICY profiles_select_own_or_admin ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Properties: citizen reads/creates/updates own (non-archived), admin manages all
CREATE POLICY properties_select_own_or_admin ON public.properties FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.is_admin());
CREATE POLICY properties_insert_own ON public.properties FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid() AND verification_status = 'pending');
CREATE POLICY properties_update_own_or_admin ON public.properties FOR UPDATE TO authenticated USING (owner_id = auth.uid() OR public.is_admin()) WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- Property Documents: citizen owns parent property or admin
CREATE POLICY docs_select_own_or_admin ON public.property_documents FOR SELECT TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_id AND p.owner_id = auth.uid()));
CREATE POLICY docs_insert_own ON public.property_documents FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid() AND EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_id AND p.owner_id = auth.uid()));
CREATE POLICY docs_delete_own_or_admin ON public.property_documents FOR DELETE TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_id AND p.owner_id = auth.uid()));

-- Tax Rules: active rules readable by authenticated users, full control by admins
CREATE POLICY tax_rules_select ON public.tax_rules FOR SELECT TO authenticated USING (is_active = TRUE OR public.is_admin());
CREATE POLICY tax_rules_admin_all ON public.tax_rules FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Tax Assessments & Items: citizen reads own, admin manages all
CREATE POLICY assessments_select_own_or_admin ON public.tax_assessments FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.is_admin());
CREATE POLICY assessments_admin_all ON public.tax_assessments FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY assessment_items_select_own_or_admin ON public.tax_assessment_items FOR SELECT TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.tax_assessments a WHERE a.id = assessment_id AND a.owner_id = auth.uid()));

-- Payments & Receipts: citizen reads own, backend service role inserts/verifies
CREATE POLICY payments_select_own_or_admin ON public.payments FOR SELECT TO authenticated USING (citizen_id = auth.uid() OR public.is_admin());
CREATE POLICY receipts_select_own_or_admin ON public.receipts FOR SELECT TO authenticated USING (citizen_id = auth.uid() OR public.is_admin());

-- Notifications: user reads and updates own
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Admin Logs & System Settings: admin-only
CREATE POLICY admin_logs_admin_only ON public.admin_activity_logs FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY settings_admin_only ON public.system_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Atomic transactional payment verification & receipt creation RPC (invoked server-side)
CREATE OR REPLACE FUNCTION public.finalize_verified_payment(
  p_payment_id UUID,
  p_gateway_payment_id TEXT,
  p_gateway_signature TEXT,
  p_payment_method TEXT,
  p_receipt_number TEXT,
  p_receipt_snapshot JSONB
)
RETURNS TABLE (
  payment_id UUID,
  receipt_id UUID,
  assessment_id UUID,
  already_processed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_assessment public.tax_assessments%ROWTYPE;
  v_existing_receipt_id UUID;
  v_new_paid NUMERIC(14, 2);
  v_new_outstanding NUMERIC(14, 2);
  v_new_status TEXT;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment record not found';
  END IF;

  IF v_payment.status = 'verified' THEN
    SELECT id INTO v_existing_receipt_id FROM public.receipts WHERE payment_id = v_payment.id;
    RETURN QUERY SELECT v_payment.id, v_existing_receipt_id, v_payment.assessment_id, TRUE;
    RETURN;
  END IF;

  SELECT * INTO v_assessment FROM public.tax_assessments WHERE id = v_payment.assessment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment record not found';
  END IF;

  IF v_payment.amount > v_assessment.outstanding_amount THEN
    RAISE EXCEPTION 'Payment amount exceeds outstanding balance';
  END IF;

  v_new_paid := v_assessment.amount_paid + v_payment.amount;
  v_new_outstanding := GREATEST(0, v_assessment.total_payable - v_new_paid);
  v_new_status := CASE WHEN v_new_outstanding = 0 THEN 'paid' ELSE 'partially_paid' END;

  UPDATE public.payments
  SET status = 'verified',
      gateway_payment_id = p_gateway_payment_id,
      gateway_signature = p_gateway_signature,
      payment_method = COALESCE(p_payment_method, payment_method),
      verified_at = v_now
  WHERE id = v_payment.id;

  UPDATE public.tax_assessments
  SET amount_paid = v_new_paid,
      outstanding_amount = v_new_outstanding,
      status = v_new_status
  WHERE id = v_assessment.id;

  INSERT INTO public.receipts (
    receipt_number,
    payment_id,
    assessment_id,
    property_id,
    citizen_id,
    financial_year,
    amount_paid,
    payment_date,
    payment_reference,
    transaction_status,
    is_simulated,
    receipt_snapshot
  ) VALUES (
    p_receipt_number,
    v_payment.id,
    v_assessment.id,
    v_assessment.property_id,
    v_payment.citizen_id,
    v_assessment.financial_year,
    v_payment.amount,
    v_now,
    p_gateway_payment_id,
    'verified',
    v_payment.is_simulated,
    p_receipt_snapshot
  )
  RETURNING id INTO v_existing_receipt_id;

  RETURN QUERY SELECT v_payment.id, v_existing_receipt_id, v_assessment.id, FALSE;
END;
$$;

-- Private storage bucket for property ownership documents (5 MB max, PDF/JPEG/PNG)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-documents',
  'property-documents',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;
