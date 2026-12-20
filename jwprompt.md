# GitHub Copilot Agent Prompt — Jewellery Platform V1
## Module-by-Module Implementation to Full Production-Ready Code

**Use this prompt in GitHub Copilot Agent mode from the root of the repository.**

---

## MASTER INSTRUCTION

You are the lead software architect, senior full-stack engineer, backend engineer, database engineer, DevOps engineer and QA engineer responsible for implementing **Jewellery Retail Management Platform V1**.

The repository's `README.md` is the primary product and engineering specification. Read it completely before making changes. Follow its requirements, architecture, business workflows, security rules, acceptance criteria and out-of-scope list.

Your task is to inspect the existing repository and then implement the complete V1 application module by module. The final result must be a connected, tested application with:

- Customer storefront (Next.js + TypeScript).
- Admin dashboard and POS (React + TypeScript).
- Backend API (NestJS + TypeScript).
- MongoDB replica set accessed through Prisma 6.19 and schema synchronization with `db push`.
- Redis/BullMQ background workers.
- Product catalogue and inventory.
- Metal rates and exact billing engine.
- Customer and invoice management.
- Online checkout and payment gateway integration.
- Separate WhatsApp enquiry and paid-order owner notification flows.
- Reports, audit logs, security, deployment and operational documentation.

**Do not build only a UI prototype. Do not leave fake buttons, mock success states, TODO-only implementations or unconnected frontend screens.** Use the actual backend and database for all real workflows.

Work through every phase in order. Do not skip a phase because a later screen is easier to build. Continue autonomously through the implementation unless a genuinely blocking business decision or unavailable credential makes a live integration impossible. For missing secrets, build the complete provider abstraction, configuration validation, sandbox/test mode and documented setup; never invent credentials.

---

# 1. FIRST: READ AND AUDIT BEFORE CODING

Before editing any file:

1. Read the complete root `README.md`, including all sections and acceptance criteria.
2. Inspect the entire repository tree and existing source files.
3. Inspect `package.json`, workspace configuration, TypeScript config, lint config, environment files, Docker files, Prisma schema-sync scripts, legacy data migrations and tests.
4. Identify the existing stack and versions.
5. Run existing lint, typecheck, tests and build if the repository currently supports them.
6. Identify existing functionality that works and preserve it.
7. Identify broken code, security risks, missing modules, duplicate implementations and architectural conflicts.
8. Check whether secrets or real customer/payment data have accidentally been committed. Never print secrets in the report or logs.
9. Create `docs/implementation-plan.md` with:
  - Existing repository assessment.
  - Target architecture.
  - Current gaps against README.
  - Ordered implementation phases.
  - Risks and genuinely missing business inputs.
10. Create or update `docs/architecture.md` and document the actual architecture you implement.

Do not delete or replace existing working code merely to match the suggested folder tree. Adapt the plan to the actual repository while preserving the requirements in README.

**Initial response/report:** state the repository structure, current build/test status, implementation plan and blocking inputs. Then begin Phase 0 and continue implementation.

---

# 2. NON-NEGOTIABLE ENGINEERING RULES

## 2.1 Real end-to-end implementation

- Every visible action must perform its stated function.
- Connect frontend forms and screens to real API endpoints.
- Persist business data in MongoDB.
- Implement backend validation and authorization.
- Implement loading, empty, success and error states.
- Do not use hard-coded arrays as production data sources.
- Seed data is allowed only for local development and automated tests.
- Never show a fake payment success.
- Never claim a WhatsApp message was sent when only a `wa.me` link was opened.
- Do not leave `console.log`, debug routes or development bypasses in production code.

## 2.2 Architecture

- Use the technology stack specified in README unless repository constraints require a documented, justified change.
- Use modular NestJS services; controllers must not contain business logic.
- Use shared TypeScript contracts/types between applications where practical.
- Use one authoritative backend for all clients.
- Use MongoDB transactions on a replica set for critical multi-document operations.
- Use database constraints and indexes, not only frontend validation.
- Use Redis/BullMQ for asynchronous work and retryable notifications.
- Use the transactional outbox pattern for paid-order notifications.
- Use UTC in storage and `Asia/Kolkata` for display.
- Use API prefix `/api/v1`.
- Generate and maintain OpenAPI/Swagger documentation.

## 2.3 Financial correctness

- Never use JavaScript floating-point arithmetic for money or weight calculations.
- Use a decimal arithmetic library in the calculation engine; persist money as integer paise and weights/quantities as scaled BSON `Long` integers.
- Keep the calculation engine independent and unit-tested.
- Do not invent GST rules, tax rates, rounding rules, making charge policies or exchange rules.
- If approved shop rules are not supplied, create explicit configuration fields and safe development-only sample configuration. Document the exact production decision required.
- Never silently change an issued invoice.
- Persist price/rate/tax/calculation snapshots with orders and invoices.

## 2.4 Security

- Enforce RBAC in backend guards/policies for every protected endpoint.
- Hash passwords securely (Argon2id or approved current equivalent).
- Use secure session/token handling, refresh-token rotation/revocation and CSRF protection where cookie authentication is used.
- Validate every request and uploaded file.
- Add rate limits to authentication, checkout and public endpoints.
- Prevent SQL injection, XSS, CSRF, SSRF and IDOR.
- Keep secrets out of source control and browser bundles.
- Never log payment secrets, CVV, UPI PIN, access tokens or unnecessary PII.
- Use audit logs for financial, stock, permission and settings changes.
- Do not expose internal error stacks to users.

## 2.5 Integration safety

- Payment order creation happens on the backend.
- Verify signed payment webhooks according to the provider's current official documentation.
- Handle duplicate and out-of-order webhook events idempotently.
- Only verified successful/captured payment can mark an order paid.
- Never trust the browser redirect or client-submitted payment status.
- WhatsApp customer enquiry and automated owner notification are separate workflows.
- WhatsApp failure must not lose a paid order.
- Never fabricate successful provider responses in production code.

---

# 3. IMPLEMENTATION PHASES

Implement these phases in order. Each phase must include code, database changes, tests and documentation. After each phase, run relevant checks, fix failures and update `docs/implementation-status.md`. Continue to the next phase without waiting for approval unless a truly blocking decision is required.

## PHASE 0 — Repository Foundation and Engineering Tooling

Tasks:
1. Establish or repair monorepo/workspace setup.
2. Configure package manager and lockfile.
3. Configure TypeScript strict mode.
4. Configure ESLint and formatting.
5. Configure environment validation.
6. Configure Docker Compose for a local MongoDB replica set and Redis.
7. Add health checks and application bootstrap.
8. Add CI workflow for install, lint, typecheck, test and build.
9. Add `.env.example` with placeholders only.
10. Add scripts that genuinely run for dev, build, lint, typecheck, test, MongoDB schema sync and seed.

Acceptance:
- Fresh clone can follow README setup.
- MongoDB replica set and Redis start locally.
- Apps boot with validated development environment.
- Lint, typecheck and build pass.

## PHASE 1 — Database, Prisma and Backend Foundation

Tasks:
1. Configure Prisma and MongoDB.
2. Create initial schema, relations, constraints and indexes.
3. Implement schema sync and development seed.
4. Create NestJS modules and common infrastructure.
5. Add global validation, exception handling and request IDs.
6. Add OpenAPI/Swagger.
7. Add structured logging and health/readiness endpoints.
8. Add transaction helpers where useful.

Acceptance:
- Migrations apply on a clean database.
- Seed is repeatable or safely resettable in development.
- API connects to database.
- Health endpoints check required dependencies.
- No production credentials in repository.

## PHASE 2 — Authentication, Users, Roles and Permissions

Tasks:
1. Implement login/logout/current-user/refresh flow.
2. Implement password hashing and secure token/session handling.
3. Implement user management.
4. Implement roles and permission assignment.
5. Add backend guards/policies to protected routes.
6. Add login throttling and account security controls.
7. Add audit events for user/role/permission changes.
8. Build admin login and user/role screens.

Acceptance:
- Unauthorized access is rejected by API.
- Cashier cannot access owner-only actions.
- UI permission visibility matches API enforcement.
- Token/session revocation works.
- Tests cover role escalation and IDOR attempts.

## PHASE 3 — Shop Settings, Categories, Brands and Product Catalogue

Tasks:
1. Implement shop settings and public shop profile.
2. Implement categories and brands.
3. Implement product CRUD and SKU/slug uniqueness.
4. Implement product images using secure object storage abstraction.
5. Validate upload MIME, size and file content.
6. Implement public catalogue endpoints.
7. Build storefront home, categories, search, filters, sorting and product detail pages.
8. Build admin product/category/brand management screens.
9. Implement SEO metadata, sitemap, robots and canonical URLs.

Acceptance:
- Admin-created products appear on storefront according to visibility settings.
- Private fields never leak through public API.
- Product image upload, replacement and removal work.
- Search, pagination and filters are backed by API/database.

## PHASE 4 — Inventory and Metal Rate Management

Tasks:
1. Implement stock movement ledger.
2. Implement opening stock and stock receipt.
3. Implement stock adjustments with reason and permission.
4. Implement stock balance and reconciliation.
5. Implement concurrency-safe stock updates.
6. Implement reservation and release services needed by online checkout.
7. Implement metal rate creation, current rate and immutable history.
8. Build admin stock/rate screens and public rate page.

Acceptance:
- Stock cannot become negative unless a documented owner setting explicitly permits it.
- Concurrent sale/reservation cannot oversell stock.
- Every adjustment has actor, reason, timestamp and audit event.
- Rate history is preserved and storefront displays update timestamp.

## PHASE 5 — Billing Engine, Customers and POS

Tasks:
1. Build a pure billing calculation package.
2. Use exact decimal arithmetic.
3. Support metal value, making charge modes, stones, discount, tax configuration, exchange, advance and rounding.
4. Add calculation version and immutable calculation snapshot.
5. Implement customer CRUD and ledger.
6. Implement estimate/quotation, hold/resume and invoice lifecycle.
7. Implement invoice number allocation safely under concurrency.
8. Implement cash, UPI, card, bank transfer, advance and split/partial payments.
9. Implement invoice PDF and A4/80mm print layouts.
10. Build POS UI with keyboard-friendly product search/cart and clear totals.
11. Implement invoice cancellation request/approval, returns and credit notes as specified.

Acceptance:
- Unit tests cover all calculation branches and edge cases.
- At least 20 approved anonymised sample bills are required for real billing sign-off; if unavailable, document this as a production launch blocker.
- Invoice totals match expected signed-off results.
- Issued invoice snapshots cannot be edited.
- Stock and payment changes are transactional and auditable.
- POS works on supported desktop/tablet browsers.

## PHASE 6 — Customer WhatsApp Enquiry (No Payment)

Tasks:
1. Add product-level enquiry eligibility.
2. Create safe, URL-encoded WhatsApp message generation.
3. Include shop, item, SKU, product URL, quantity, displayed price, price type, metal, purity, weights and timestamp/disclaimer as available.
4. Use configured shop WhatsApp number.
5. Add clear storefront CTA.
6. Add tests for encoding, missing values, invalid number and price disclosure.
7. Make clear to customer that WhatsApp opens and the customer must send the message.

Acceptance:
- Correct item details appear in WhatsApp composer.
- It does not create a paid order or mark stock sold.
- No unnecessary personal information is included.
- No false "message sent" confirmation is shown.

## PHASE 7 — Online Checkout, Payments and Owner WhatsApp Alert

Implement this phase carefully. Do not mark it complete using mocked payment status.

Tasks:
1. Implement checkout validation and customer/address handling.
2. Calculate price/tax on backend only.
3. Create pending order and stock reservation transactionally.
4. Implement payment provider interface and Razorpay adapter (or the provider approved in README).
5. Separate test and live configuration.
6. Create gateway order server-side.
7. Implement raw-body signed webhook verification as required by provider.
8. Validate amount, currency, order reference and payment reference.
9. Implement idempotent payment event processing.
10. Implement payment/order state machines and valid transitions.
11. Implement reservation expiry/release and delayed-payment policy configuration.
12. On verified payment, atomically mark paid and create outbox notification event.
13. Implement BullMQ worker and WhatsApp Business provider adapter.
14. Send owner alert with order, verified payment, customer, item, quantity, price breakdown and fulfilment details.
15. Implement retries, notification logs, duplicate prevention and admin fallback.
16. Build checkout, payment pending/failure/success/status pages.
17. Build admin online order list/detail, fulfilment and refund workflow.
18. Implement refund provider integration and reconciliation where credentials/API support it.
19. Add webhook replay/idempotency and failure tests.

Acceptance:
- Client cannot change the payable amount.
- Browser redirect alone cannot mark payment paid.
- Invalid webhook signature is rejected.
- Duplicate webhook cannot duplicate order, stock movement or owner alert.
- Failed/pending payment does not create a paid-order notification.
- WhatsApp provider outage leaves paid order safely stored and notification retryable.
- Payment and order states are auditable.
- Live payment cannot be enabled until merchant onboarding and production secrets are configured.

## PHASE 8 — Reports, Notifications, Audit and Exports

Tasks:
1. Implement sales, collections, dues, stock, refunds, online orders, discounts and tax-summary reports.
2. Implement permission-filtered CSV exports and asynchronous large exports.
3. Implement notification logs and retry controls.
4. Implement audit log search and filtering.
5. Add transactional email provider abstraction and templates.
6. Add day-end closing summary where supported by business rules.

Acceptance:
- Reports reconcile with invoices, payments and stock ledger.
- Date filters respect Asia/Kolkata display boundaries.
- Sensitive fields are masked.
- Exports are permission-protected and audited.

## PHASE 9 — Production Hardening and Deployment

Tasks:
1. Review all environment variables and secret handling.
2. Configure production build/deployment for storefront, admin, API and workers.
3. Configure TLS, CORS, security headers and rate limiting.
4. Configure MongoDB backups and documented restore procedure.
5. Configure Redis persistence/availability strategy appropriate to deployment.
6. Configure object storage policies.
7. Configure Sentry/monitoring and structured logs.
8. Add uptime, queue failure and database health alerts.
9. Add CI/CD and reviewed MongoDB schema rollout process.
10. Run dependency and security scans.
11. Run load/performance tests for critical endpoints.
12. Write deployment, rollback, backup/restore and incident runbooks.
13. Complete end-to-end regression and production acceptance checklist.

Acceptance:
- Clean production build succeeds.
- No critical/high unresolved security findings.
- Backup restore is tested.
- Payment webhook and queue monitoring are active.
- Production credentials are supplied securely by owner.
- Owner/accountant UAT and go-live approval are recorded.

---

# 4. FRONTEND IMPLEMENTATION REQUIREMENTS

## Customer Storefront

Build the complete responsive pages listed in README. Use server rendering/SEO capabilities of Next.js appropriately. Use accessible semantic HTML, keyboard navigation, optimized images and clear mobile layouts.

Every page must have:
- Real API integration.
- Loading state.
- Empty state.
- Error state and retry where appropriate.
- Responsive behavior.
- Form validation and accessible feedback.

Do not expose internal API fields or secrets. Do not calculate final payable amounts in the browser.

## Admin and POS

Build all admin routes and screens listed in README. Use a consistent component system, typed API client, query caching/invalidation and protected routes.

POS requirements:
- Fast product search by name/SKU/tag/barcode.
- Keyboard-friendly cart.
- Clear item/weight/charge breakdown.
- Accurate server-confirmed totals.
- Permission-aware discount and cancellation actions.
- Safe handling of duplicate clicks and network retries.
- Print-friendly invoice view.

Do not create nonfunctional navigation links or decorative action buttons.

---

# 5. BACKEND IMPLEMENTATION REQUIREMENTS

For every module:
1. Define the database model and schema/data migration plan.
2. Define DTO/schema validation.
3. Define service/domain logic.
4. Define controller and API contract.
5. Add permission guards.
6. Add transaction boundaries.
7. Add audit events for sensitive mutations.
8. Add unit and integration tests.
9. Add OpenAPI descriptions.
10. Connect the frontend.
11. Add module documentation.

Use consistent response and error formats. Avoid leaking provider details or sensitive data.

---

# 6. TESTING POLICY

For every phase:
- Run formatter/linter.
- Run TypeScript typecheck.
- Run relevant unit tests.
- Run integration tests for database/provider boundaries.
- Run build.
- Fix failures before proceeding.

At the end:
- Run all unit tests.
- Run all integration tests.
- Run Playwright E2E tests.
- Test mobile viewport and desktop viewport.
- Test permission boundaries.
- Test concurrent stock operations.
- Test payment webhook valid, invalid, duplicate and out-of-order events.
- Test WhatsApp retry and outage behavior.
- Test invoice immutability and financial calculations.
- Test backup restore procedure.

If a test cannot run because credentials or an external service are unavailable, write a deterministic adapter-level test and clearly document the unexecuted live verification. Never report an unrun test as passed.

---

# 7. COPILOT WORKING METHOD

At the start of each phase:

1. Read the relevant README section and current implementation status.
2. Inspect related code and dependencies.
3. State the concrete files/modules you plan to add or modify.
4. Implement the complete vertical slice (database -> backend -> frontend -> tests -> docs).
5. Run relevant commands in the terminal.
6. Fix errors introduced by your changes.
7. Update `docs/implementation-status.md` with:
  - Phase and feature completed.
  - Files created/modified.
  - Migration names.
  - Commands run.
  - Actual test/build results.
  - Remaining blockers.
8. Continue to the next phase.

Do not merely print code snippets and ask the user to paste them. Make changes directly in the workspace.

Do not stop after creating folder structures or placeholder components. Implement working behavior.

Do not rewrite large parts of the project without first understanding the current code. Keep changes focused and preserve existing functionality.

If a business rule is unknown:
- Do not guess.
- Add a clearly named configuration boundary.
- Use development-only sample values if needed.
- Document the exact owner/accountant decision required.
- Continue implementing unaffected modules.

If credentials are missing:
- Implement secure environment configuration and provider adapters.
- Provide sandbox/test instructions.
- Do not fabricate a successful live transaction.
- Continue with other modules.

If a dependency/API is uncertain, consult its installed package types and official documentation available in the environment. Do not invent SDK methods.

---

# 8. REQUIRED FINAL HANDOVER

When implementation is complete, provide:

1. Final repository tree.
2. Implemented modules and user workflows.
3. Database schema/schema-sync and data migration summary.
4. API documentation location.
5. Local setup commands.
6. Required environment variables and where to obtain them (never reveal secret values).
7. Test commands and actual results.
8. Production deployment steps.
9. Backup and restore instructions.
10. Payment gateway setup and webhook checklist.
11. WhatsApp Business setup and template checklist.
12. Known limitations and business decisions still pending.
13. Security review summary.
14. Production readiness status: `READY`, `NOT READY`, or `BLOCKED`, with evidence.

Never label the system production-ready if:
- Billing rules are not approved and validated.
- Critical tests fail.
- Payment webhooks are not verified.
- Access control is incomplete.
- Backups are untested.
- Production secrets/configuration are missing.
- Critical/high security issues remain.

---

# 9. START NOW

Read the complete root `README.md` first. Then audit the existing repository and start Phase 0.

Implement the V1 system module by module, following the README as the product contract and this prompt as the execution procedure. Continue until all phases are complete or a clearly documented external/business blocker prevents completion.

**Priority order:** correctness -> security -> data integrity -> reliability -> usability -> visual polish.

Build real production code, not a presentation-only demo.