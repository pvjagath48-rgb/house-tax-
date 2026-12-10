# NIVARA — Resend Transactional Email Setup

## Required Backend Environment Variables

Configure these keys strictly in `backend/.env` (never expose them in `frontend/.env` or `VITE_*` variables):

```env
RESEND_API_KEY=re_your_api_key
EMAIL_FROM=NIVARA Notifications <notifications@yourdomain.com>
APP_BASE_URL=https://your-nivara-domain.vercel.app
EMAIL_ENABLED=true
CRON_ENABLED=true
TAX_REMINDER_UPCOMING_DAYS=7
NOTIFICATION_RETENTION_DAYS=90
```

## Development vs. Production Safety

- When `EMAIL_ENABLED=false` or `RESEND_API_KEY` is omitted, NIVARA operates safely in `development_mock` mode (`provider: dev_log`): emails are rendered, validated, and recorded in `notification_deliveries` without dispatching real external messages.
- In `NODE_ENV=test`, live Resend delivery and `node-cron` background timers stay disabled automatically.
- Verify your sending domain (SPF/DKIM DNS records) in your Resend dashboard before enabling `EMAIL_ENABLED=true` in production.

## Branded Templates (12 Total)

1. `welcome` — New citizen onboarding
2. `email_verification` — Email confirmation guidance (paired non-duplicatively with Supabase Auth)
3. `password_reset` — Security recovery instructions (never includes tokens/passwords)
4. `property_registration` — Property submission confirmation
5. `property_approved` — Verified approval + next steps
6. `property_rejected` — Reasoned rejection + correction steps
7. `tax_assessment` — Issued tax assessment details
8. `upcoming_tax_due` — Pre-due reminder
9. `overdue_tax_reminder` — Past-due balance notice
10. `payment_confirmation` — Verified payment settlement summary
11. `receipt_available` — Digital PDF receipt link
12. `admin_announcement` — Authorized municipal communication

All template variables undergo HTML escaping (`escapeHtml`) and CRLF header sanitization (`sanitizeHeaderText`) to prevent XSS and email header injection.
