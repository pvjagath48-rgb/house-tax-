# NIVARA — REST API Documentation

- **Base URL:** `/api`
- **Interactive Swagger UI:** `GET /api/docs` (OpenAPI JSON at `GET /api/docs.json`, enabled in non-production or admin-protected in production)

## Response Envelope

**Success:**

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {}
}
```

**Error:**

```json
{
  "success": false,
  "message": "A clear error message",
  "code": "VALIDATION_ERROR",
  "errors": []
}
```

## Token Refresh Flow

1. `POST /api/auth/login` returns `{ session: { accessToken, refreshToken, expiresAt, tokenType } }`.
2. Clients pass `Authorization: Bearer <accessToken>` on protected requests.
3. When `accessToken` nears expiry or returns `401 INVALID_TOKEN`, the client posts `{ "refreshToken": "<refreshToken>" }` to `POST /api/auth/refresh` to receive a rotated `{ accessToken, refreshToken, expiresAt }`.
4. `POST /api/auth/logout` revokes the active Supabase session.

## Document Upload Rules

- **Endpoint:** `POST /api/properties/:id/documents` (`multipart/form-data`, field `file`, optional `documentType`)
- **Permitted MIME Types & Extensions:** `application/pdf` (`.pdf`), `image/jpeg` (`.jpg`, `.jpeg`), `image/png` (`.png`)
- **Validation:** Extension + MIME + file magic-byte signature verification
- **Maximum Size:** `5 MB` (`5,242,880` bytes)
- **Download Access:** `GET /api/documents/:id` generates a short-lived private signed URL (`SIGNED_URL_TTL_SECONDS`, default `120s`); public bucket URLs are never exposed.

## Endpoint Groups

- **Health & Public:** `GET /api/health`, `GET /api/public/statistics`, `GET /api/public/wards`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`
- **Profiles:** `GET /api/profiles/me`, `PATCH /api/profiles/me`, `GET /api/profiles/me/notifications`
- **Properties & Documents:** `POST /api/properties`, `GET /api/properties`, `GET /api/properties/:id`, `PATCH /api/properties/:id`, `DELETE /api/properties/:id`, `GET /api/properties/:id/documents`, `POST /api/properties/:id/documents`, `GET /api/documents/:id`, `DELETE /api/documents/:id`
- **Tax & Assessments:** `GET /api/tax/rules`, `GET /api/assessments`, `GET /api/assessments/:id`
- **Payments & Receipts:** `GET /api/payments/config`, `POST /api/payments/webhook` (`X-Razorpay-Signature` HMAC), `POST /api/payments/create-order`, `POST /api/payments/verify`, `GET /api/payments`, `GET /api/payments/:id`, `GET /api/payments/:id/receipt`, `GET /api/receipts`, `GET /api/receipts/:id`, `GET /api/receipts/:id/download`
- **Notifications & Preferences:** `GET /api/notifications` (`category`, `unreadOnly`), `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `GET /api/notification-preferences`, `PATCH /api/notification-preferences`
- **Admin (`admin` / `super_admin`):**
  - `GET /api/admin/communications`, `GET /api/admin/communications/templates`, `GET /api/admin/communications/templates/:name/preview`, `GET /api/admin/communications/:id`, `POST /api/admin/communications/announcements`, `POST /api/admin/communications/:id/retry`
  - `GET /api/admin/properties`, `GET /api/admin/properties/:id`, `PATCH /api/admin/properties/:id/approve`, `PATCH /api/admin/properties/:id/reject`
  - `GET /api/admin/citizens`, `GET /api/admin/citizens/:id`, `PATCH /api/admin/citizens/:id/status`
  - `GET /api/admin/tax/rules`, `POST /api/admin/tax/rules`, `PATCH /api/admin/tax/rules/:id`, `PATCH /api/admin/tax/rules/:id/deactivate`, `PATCH /api/admin/tax/rules/:id/activate`
  - `POST /api/admin/assessments/preview`, `POST /api/admin/assessments`, `GET /api/admin/assessments`, `GET /api/admin/assessments/:id`
  - `GET /api/admin/payments`, `GET /api/admin/defaulters`, `POST /api/admin/defaulters/:id/remind`
  - `GET /api/admin/wards`, `POST /api/admin/wards`, `PATCH /api/admin/wards/:id`, `DELETE /api/admin/wards/:id`
  - `GET /api/admin/reports` (`category`, `format=json|csv|pdf`, date/ward/FY/search filters)
  - `GET /api/admin/notifications`, `POST /api/admin/notifications`
  - `GET /api/admin/settings` (`PATCH /api/admin/settings` requires `super_admin`)
  - `GET /api/admin/users`, `PATCH /api/admin/users/:id/role` (`super_admin` only)
  - `GET /api/admin/dashboard/{overview,collections,properties,wards,recent-activity}`
