-- Profile avatar uploads are performed by the server after authentication.
-- Keep direct profile edits available to the authenticated API role as well.
GRANT UPDATE ON TABLE public.profiles TO authenticated;

-- Supabase Storage keeps metadata in the storage schema. The backend uses the
-- service-role client for private avatar/document uploads.
GRANT USAGE ON SCHEMA storage TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA storage TO service_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA storage TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA storage
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA storage
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO service_role;
