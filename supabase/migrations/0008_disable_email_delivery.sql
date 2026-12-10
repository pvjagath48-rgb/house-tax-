-- Transactional email is disabled; keep new delivery records from implying a live provider.
ALTER TABLE public.notification_deliveries
  ALTER COLUMN provider SET DEFAULT 'disabled';

UPDATE public.notification_deliveries
SET provider = 'disabled',
    delivery_status = 'permanently_failed',
    error_category = 'provider_unavailable',
    error_message = 'Transactional email delivery is disabled',
    next_retry_at = NULL
WHERE channel = 'email'
  AND delivery_status IN ('queued', 'failed', 'retrying');
