-- PostgREST uses the authenticated database role for citizen API requests.
-- Keep RLS enabled; these grants only allow the policies in 0002 to run.
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT ON TABLE
  public.wards,
  public.profiles,
  public.properties,
  public.property_documents,
  public.tax_rules,
  public.tax_assessments,
  public.tax_assessment_items,
  public.payments,
  public.receipts,
  public.notifications
TO authenticated;

GRANT INSERT, UPDATE ON TABLE public.properties TO authenticated;
GRANT INSERT ON TABLE public.property_documents TO authenticated;
GRANT UPDATE ON TABLE public.notifications TO authenticated;

