# NIVARA — Email Delivery

NIVARA no longer integrates with Resend or another transactional-email provider. Application notices continue to appear in citizens' in-app notification feeds; outbound transactional notification emails are recorded as disabled and are not sent.

Email templates remain available for preview in the admin portal. Supabase Auth may independently send account verification and password-recovery messages according to the Supabase project's Auth email configuration.

There is no `RESEND_API_KEY`, `EMAIL_FROM`, or `EMAIL_ENABLED` setting to configure. To enable transactional email in the future, integrate and test a provider explicitly before changing this behavior.
