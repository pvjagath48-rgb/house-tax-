-- NIVARA Development Seed Data (Dev/Demo Environment Only)
-- Never run fictional collection numbers in production environments.

INSERT INTO public.wards (code, name, zone, is_active)
VALUES
  ('WARD-01', 'Central Civic Enclave', 'Central', TRUE),
  ('WARD-02', 'Northridge Boulevard', 'North', TRUE),
  ('WARD-03', 'Emerald Park District', 'East', TRUE),
  ('WARD-04', 'South Crest Gardens', 'South', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.system_settings (key, value)
VALUES
  ('platform_mode', '{"simulatedPaymentsEnabled": true, "defaultCurrency": "INR"}'::JSONB)
ON CONFLICT (key) DO NOTHING;
