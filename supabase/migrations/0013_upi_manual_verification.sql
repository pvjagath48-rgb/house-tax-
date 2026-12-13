-- NIVARA UPI QR payments: citizen submission + administrator verification.
-- This extends the existing payments ledger; it does not create a duplicate payment table.

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_provider_check,
  DROP CONSTRAINT IF EXISTS payments_status_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_provider_check
    CHECK (provider IN ('razorpay', 'simulated', 'upi_qr')),
  ADD CONSTRAINT payments_status_check
    CHECK (status IN ('created', 'pending', 'pending_verification', 'authorized', 'verified', 'rejected', 'cancelled', 'failed', 'refunded', 'partially_refunded'));

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS transaction_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_remarks TEXT,
  ADD COLUMN IF NOT EXISTS proof_file_path TEXT,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_transaction_reference
  ON public.payments (lower(transaction_reference))
  WHERE transaction_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_manual_verification
  ON public.payments (status, submitted_at DESC)
  WHERE provider = 'upi_qr';

-- Citizen submissions are restricted to their own assessment and cannot set a verified state.
DROP POLICY IF EXISTS payments_insert_own_upi_submission ON public.payments;
CREATE POLICY payments_insert_own_upi_submission ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (
    citizen_id = auth.uid()
    AND provider = 'upi_qr'
    AND status = 'pending_verification'
    AND EXISTS (SELECT 1 FROM public.tax_assessments a WHERE a.id = assessment_id AND a.owner_id = auth.uid())
  );

-- All status transitions and proof storage remain backend/service-role operations.
CREATE OR REPLACE FUNCTION public.verify_upi_payment(
  p_payment_id UUID,
  p_admin_id UUID,
  p_receipt_number TEXT,
  p_receipt_snapshot JSONB
)
RETURNS TABLE(payment_id UUID, receipt_id UUID, already_processed BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_payment public.payments%ROWTYPE; v_assessment public.tax_assessments%ROWTYPE; v_receipt UUID; v_now TIMESTAMPTZ := NOW();
BEGIN
  IF NOT public.is_admin(p_admin_id) THEN RAISE EXCEPTION 'Administrator privileges required'; END IF;
  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment record not found'; END IF;
  IF v_payment.status = 'verified' THEN
    SELECT id INTO v_receipt FROM public.receipts WHERE payment_id = v_payment.id;
    RETURN QUERY SELECT v_payment.id, v_receipt, TRUE; RETURN;
  END IF;
  IF v_payment.provider <> 'upi_qr' OR v_payment.status <> 'pending_verification' THEN RAISE EXCEPTION 'Payment is not awaiting UPI verification'; END IF;
  SELECT * INTO v_assessment FROM public.tax_assessments WHERE id = v_payment.assessment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.amount > v_assessment.outstanding_amount THEN RAISE EXCEPTION 'Payment exceeds the current outstanding balance'; END IF;
  UPDATE public.payments SET status = 'verified', verified_at = v_now, verified_by = p_admin_id, payment_method = 'upi' WHERE id = v_payment.id;
  UPDATE public.tax_assessments SET amount_paid = amount_paid + v_payment.amount,
    outstanding_amount = GREATEST(0, total_payable - (amount_paid + v_payment.amount)),
    status = CASE WHEN GREATEST(0, total_payable - (amount_paid + v_payment.amount)) = 0 THEN 'paid' ELSE 'partially_paid' END
    WHERE id = v_assessment.id;
  INSERT INTO public.receipts (receipt_number, payment_id, assessment_id, property_id, citizen_id, financial_year, amount_paid, payment_date, payment_reference, transaction_status, is_simulated, receipt_snapshot)
    VALUES (p_receipt_number, v_payment.id, v_assessment.id, v_assessment.property_id, v_payment.citizen_id, v_assessment.financial_year, v_payment.amount, COALESCE(v_payment.payment_date, v_now), COALESCE(v_payment.transaction_reference, v_payment.id::TEXT), 'verified', FALSE, p_receipt_snapshot) RETURNING id INTO v_receipt;
  RETURN QUERY SELECT v_payment.id, v_receipt, FALSE;
END; $$;

