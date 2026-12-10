-- Phase 10: Notification Delivery Tracking, Citizen Preferences & Distributed Cron Locks

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'system'
    CHECK (category IN ('account', 'property', 'assessment', 'payment', 'reminder', 'system')),
  ADD COLUMN IF NOT EXISTS dedupe_key TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES public.notifications(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'in_app')),
  category TEXT NOT NULL CHECK (category IN ('account', 'property', 'assessment', 'payment', 'reminder', 'system')),
  recipient_email TEXT NOT NULL,
  template_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'queued'
    CHECK (delivery_status IN ('queued', 'sent', 'failed', 'retrying', 'permanently_failed')),
  provider TEXT NOT NULL DEFAULT 'resend',
  provider_reference TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  max_retries INTEGER NOT NULL DEFAULT 3 CHECK (max_retries >= 0),
  next_retry_at TIMESTAMPTZ,
  error_category TEXT,
  error_message TEXT,
  dedupe_key TEXT UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_property_updates BOOLEAN NOT NULL DEFAULT TRUE,
  email_assessment_updates BOOLEAN NOT NULL DEFAULT TRUE,
  email_payment_updates BOOLEAN NOT NULL DEFAULT TRUE,
  email_tax_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  email_announcements BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_locks (
  job_name TEXT PRIMARY KEY,
  locked_by TEXT NOT NULL,
  locked_until TIMESTAMPTZ NOT NULL,
  last_run_at TIMESTAMPTZ,
  last_status TEXT,
  last_summary JSONB NOT NULL DEFAULT '{}'::JSONB
);

CREATE INDEX IF NOT EXISTS idx_deliveries_status_retry ON public.notification_deliveries (delivery_status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_deliveries_user_created ON public.notification_deliveries (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deliveries_category ON public.notification_deliveries (category, created_at DESC);

ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_locks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Citizens can view own notification preferences" ON public.notification_preferences;
CREATE POLICY "Citizens can view own notification preferences"
  ON public.notification_preferences FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Citizens can upsert own notification preferences" ON public.notification_preferences;
CREATE POLICY "Citizens can upsert own notification preferences"
  ON public.notification_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Citizens can update own notification preferences" ON public.notification_preferences;
CREATE POLICY "Citizens can update own notification preferences"
  ON public.notification_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view delivery logs" ON public.notification_deliveries;
CREATE POLICY "Admins can view delivery logs"
  ON public.notification_deliveries FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view job locks" ON public.job_locks;
CREATE POLICY "Admins can view job locks"
  ON public.job_locks FOR SELECT
  USING (public.is_admin());
