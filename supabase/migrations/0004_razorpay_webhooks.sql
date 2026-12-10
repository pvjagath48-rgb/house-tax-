-- Phase 9: Razorpay Gateway Mode Tracking & Verified Webhook Idempotency

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS gateway_mode TEXT NOT NULL DEFAULT 'test'
    CHECK (gateway_mode IN ('test', 'live', 'simulated')),
  ADD COLUMN IF NOT EXISTS webhook_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  gateway_order_id TEXT,
  gateway_payment_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_gateway_order ON public.payments (gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_order ON public.payment_webhook_events (gateway_order_id);

ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

-- Restrict webhook audit logs strictly to privileged backend / service-role access
DROP POLICY IF EXISTS "No direct public access to payment_webhook_events" ON public.payment_webhook_events;
CREATE POLICY "Admins can view payment webhook audit events"
  ON public.payment_webhook_events FOR SELECT
  USING (public.is_admin());
