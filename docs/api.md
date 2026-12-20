# API Overview

All API routes use `/api/v1`. OpenAPI/Swagger is served at `/api/docs`.

Implemented routes include:

- `GET /health`
- `GET /auth/csrf`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`
- Owner-permission-protected `GET /users`, `GET /roles`, `POST /users`, `PATCH /users/:id/status`
- `GET /public/items`, `GET /public/items/:slug`, `GET /public/categories`, `GET /public/brands`, `GET /public/rates/current`, `GET /public/stores`, `GET /public/shop`, `POST /public/contact`
- Protected item/category/brand administration, stock balance/receipt/adjustment/movement, rate history/create and customer list/create/ledger routes
- `POST /invoices/preview` (non-binding) and `POST /invoices` (returns `BILLING_RULES_NOT_APPROVED` until the production gate is satisfied)

Protected writes use an HttpOnly access cookie and a CSRF header token from `GET /auth/csrf`. The refresh token is opaque, stored hashed server-side, rotated on refresh and revoked at logout. Access tokens are bound to their database session, so logout, password changes and account disablement also invalidate outstanding access tokens. Password changes revoke every session and require a fresh sign-in. Permission keys are loaded from the database on each guarded request. DTOs reject unknown fields.

Error responses have `statusCode`, `code`, `message`, optional `fieldErrors`, and `requestId`. Public catalogue endpoints only select fields approved for display. See Swagger for DTO schemas and response shapes.

Checkout, payment webhooks, invoice issuance/PDF, return workflows, report exports, image uploads and notification worker endpoints are not implemented yet.
