-- NIVARA — Phase 12: authorization hardening and query indexes

CREATE OR REPLACE FUNCTION public.is_super_admin(uid UUID DEFAULT auth.uid())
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
      AND role = 'super_admin'
  );
$$;

-- Only a super administrator may change profile roles.
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.uid() IS NOT NULL
     AND NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only super administrators may modify account roles';
  END IF;
  RETURN NEW;
END;
$$;

-- Property documents: citizens may access only their own object paths; administrators may access all.
DROP POLICY IF EXISTS "Property documents are private" ON storage.objects;
CREATE POLICY "Property documents owner read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'property-documents'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.properties p
        WHERE p.owner_id = auth.uid()
          AND name LIKE 'properties/' || p.id::text || '/%'
      )
      OR name LIKE 'avatars/' || auth.uid()::text || '/%'
    )
  );

DROP POLICY IF EXISTS "Property documents owner insert" ON storage.objects;
CREATE POLICY "Property documents owner insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'property-documents'
    AND (
      public.is_admin()
      OR name LIKE 'avatars/' || auth.uid()::text || '/%'
      OR EXISTS (
        SELECT 1
        FROM public.properties p
        WHERE p.owner_id = auth.uid()
          AND name LIKE 'properties/' || p.id::text || '/%'
      )
    )
  );

DROP POLICY IF EXISTS "Property documents owner delete" ON storage.objects;
CREATE POLICY "Property documents owner delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'property-documents'
    AND (
      public.is_admin()
      OR name LIKE 'avatars/' || auth.uid()::text || '/%'
      OR EXISTS (
        SELECT 1
        FROM public.properties p
        WHERE p.owner_id = auth.uid()
          AND name LIKE 'properties/' || p.id::text || '/%'
      )
    )
  );

-- Generated reports are accessible only through the privileged backend, never directly.
DROP POLICY IF EXISTS "No direct access to report objects" ON storage.objects;
CREATE POLICY "No direct access to report objects"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'admin-reports' AND public.is_admin());

CREATE INDEX IF NOT EXISTS idx_properties_owner_status
  ON public.properties (owner_id, verification_status, is_archived);

CREATE INDEX IF NOT EXISTS idx_assessments_status_due
  ON public.tax_assessments (status, due_date);

CREATE INDEX IF NOT EXISTS idx_payments_assessment_status_created
  ON public.payments (assessment_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);
