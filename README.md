# Jewellery Retail Management Platform
## V1 — Full-Production Development README

> **Product:** Jewellery Retail Management Platform  
> **Version:** 1.0.0  
> **Release target:** Production-ready web platform with customer storefront, admin/POS, backend API, database, online checkout, WhatsApp enquiry and paid-order notifications.  
> **Primary market:** India  
> **Timezone:** `Asia/Kolkata`  
> **Currency:** INR (₹)

This README is the implementation contract for the V1 product. It is intended for developers and AI coding agents. Build a complete, secure, tested application—not a static UI prototype.

---

# 1. Product Overview

Build one connected jewellery retail platform consisting of:

1. **Customer Website (Frontend):** public catalogue, product details, current shop rates, WhatsApp enquiry and online checkout.
2. **Admin Dashboard + POS (Frontend):** products, inventory, rates, customers, counter billing, invoices, online orders, reports and settings.
3. **Backend API:** authentication, permissions, business rules, pricing, billing, orders, payment verification, notifications and reporting.
4. **Database:** one authoritative MongoDB replica set accessed through Prisma for all clients.
5. **Integrations:** payment gateway, WhatsApp Business Platform/provider, email, object storage and monitoring.

All clients must use the same backend and business rules. Never duplicate financial calculations in the browser or mobile app.

## 1.1 V1 Customer Purchase Paths

A customer must have two clearly separate choices on an eligible product page:

### Path A — WhatsApp Order Request (No Online Payment)

1. Customer opens a product.
2. Customer enters contact information, requested quantity and fulfilment preference.
3. Customer consents to sharing those details with the shop and selects **Continue in WhatsApp**.
4. Website opens WhatsApp with the product, displayed price, order request and customer information pre-filled.
5. Customer reviews and manually sends the message.
6. The shop must confirm availability, final price, payment and delivery. Opening WhatsApp does not confirm an order.

Online **Pay now** remains disabled until order creation, a payment gateway and signed payment verification are implemented and configured.

This is an enquiry, not a paid or confirmed online order. Do not show it as a paid order in the admin dashboard.

### Path B — Buy Online (Online Payment)

1. Customer selects **Buy Now / Order Online**.
2. Customer enters contact and delivery/pickup details.
3. Backend validates stock and calculates the final payable amount.
4. Backend creates a payment order with the configured gateway.
5. Customer completes payment on the gateway checkout.
6. Backend verifies the signed webhook/payment status.
7. Only after verified successful payment is the order marked **Paid**.
8. System queues an owner WhatsApp notification containing the order and customer details.
9. Owner/admin prepares the item, contacts the customer and arranges delivery or pickup.

A browser redirect or success screen is never sufficient proof of payment.

---

# 2. V1 Scope

## 2.1 Customer Website

- Premium responsive home page.
- Jewellery catalogue and category pages.
- Product detail page with image gallery.
- Product search, filters, sorting and pagination.
- Product SKU/tag, metal, purity, weights and available stock display.
- Current shop-entered gold/silver rates with source and update timestamp.
- Clear fixed-price versus indicative-price labels.
- Store information, opening hours, location, contact and enquiry form.
- WhatsApp enquiry action with pre-filled item information.
- Online checkout for products enabled for online sale.
- Payment status and order confirmation page.
- SEO metadata, sitemap, robots.txt, canonical URLs and structured data.
- Privacy policy, terms, shipping/delivery and cancellation/refund policy pages.

## 2.2 Admin Dashboard and POS

- Secure login, logout and session management.
- Role and permission management.
- Dashboard with sales, collections, dues, online orders and stock alerts.
- Product/category/brand management.
- Product images and gallery management.
- SKU/tag/barcode/QR identification.
- Stock receipt, sale, return and adjustment ledger.
- Daily metal rate entry and rate history.
- Customer profiles and customer ledger.
- POS search/scan, cart and invoice preview.
- Making charges, stone charges, discounts, tax and exchange calculation.
- Cash, UPI, card, bank transfer, advance and split payment recording.
- Estimate/quotation, hold/resume and invoice lifecycle.
- PDF invoice generation and A4/80mm print layouts.
- Online order management and fulfilment status.
- Payment verification view and refund workflow.
- WhatsApp/email notification logs.
- Reports, exports, audit logs and business settings.

## 2.3 Explicitly Out of Scope for V1

Unless separately approved, do not include:
- Multi-branch stock synchronization.
- Offline POS synchronization.
- Customer native mobile app.
- Gold saving schemes.
- Automated external market-rate feed.
- Loyalty points and referral engine.
- AI recommendations.
- Complex accounting/ERP integration.

Keep architecture extensible, but do not delay V1 for these features.

---

# 3. Recommended Technology Stack

Use a TypeScript monorepo.

| Layer | Technology | Purpose |
|---|---|---|
| Storefront + Admin/POS | Next.js, TypeScript, Tailwind CSS | Public storefront and co-hosted `/admin` operations |
| UI components | shadcn/ui + accessible primitives | Consistent admin UI |
| Backend | NestJS, TypeScript | REST API and domain modules |
| ORM | Prisma 6.19 | Type-safe MongoDB database access and schema sync |
| Database | MongoDB replica set | Transactional source of truth |
| Queue/cache | Redis + BullMQ | WhatsApp, email, PDF and retry jobs |
| Validation | Zod or class-validator | Request and form validation |
| API documentation | OpenAPI / Swagger | Contract and integration docs |
| Object storage | S3-compatible storage / Cloudflare R2 | Product images and invoice files |
| Payments | Razorpay or another approved Indian gateway | Online checkout |
| WhatsApp | WhatsApp Business Platform Cloud API or approved provider | Owner/customer notifications |
| Email | Verified transactional email provider | Receipts and account emails |
| Monitoring | Sentry + structured application logs | Errors and diagnostics |
| Testing | Vitest/Jest, Supertest, Playwright | Unit, API and browser tests |

Use currently supported stable versions and commit the lockfile. Do not use experimental dependencies in critical payment or billing paths without approval.

---

# 4. Monorepo Structure

Suggested repository:

```text
jewellery-platform/
├── apps/
│   ├── web/                        # Next.js storefront and integrated /admin routes
│   └── api/                        # NestJS backend
├── packages/
│   ├── contracts/                  # Shared DTOs, schemas and API types
│   ├── domain/                     # Shared domain types and constants
│   ├── billing-engine/             # Exact financial calculations
│   ├── ui/                         # Shared design tokens/components if useful
│   └── config/                     # Shared lint/TS configuration
├── infra/
│   ├── docker/
│   ├── nginx/
│   └── deployment/
├── docs/
│   ├── architecture.md
│   ├── api.md
│   ├── billing-rules.md
│   ├── security.md
│   ├── deployment.md
│   └── runbooks/
├── .env.example
├── docker-compose.yml
├── package.json
├── package-lock.json
└── README.md
```

Use npm workspaces. Keep modules independently testable.

---

# 5. Architecture and Engineering Rules

## 5.1 Backend as Source of Truth

- Frontend must never decide final payable amounts.
- Backend validates all IDs, quantities, permissions and state transitions.
- Use database transactions for invoice creation, stock movements, order creation and payment state changes.
- Use idempotency keys for payment creation and order-sensitive operations.
- Use an outbox pattern for reliable asynchronous notifications.
- Never trust customer-submitted price, discount, tax or payment status.
- Use UTC for stored timestamps and `Asia/Kolkata` for user-facing dates.

## 5.2 Modular Backend

Create clear NestJS modules:

```text
src/
├── auth/
├── users/
├── roles-permissions/
├── shop-settings/
├── catalogue/
├── categories/
├── brands/
├── inventory/
├── metal-rates/
├── customers/
├── billing/
├── invoices/
├── payments/
├── online-orders/
├── returns-credit-notes/
├── notifications/
│   ├── whatsapp/
│   └── email/
├── reports/
├── uploads/
├── audit/
├── health/
└── common/
```

Do not put the entire business logic in controllers. Controllers handle transport; services/domain modules enforce rules.

## 5.3 API Conventions

- Prefix: `/api/v1`
- JSON request/response.
- Consistent error format with machine-readable code and safe message.
- Pagination: `page`, `limit`, `total`, `totalPages`.
- Filtering and sorting must be allow-listed.
- Validate and normalize all input.
- Use request/correlation IDs.
- Do not expose stack traces or internal provider errors to customers.

Example error:

```json
{
  "statusCode": 400,
  "code": "INSUFFICIENT_STOCK",
  "message": "The requested quantity is not available.",
  "requestId": "req_example"
}
```

---

# 6. Roles and Permissions

Enforce all permissions in backend guards/policies. Hiding a button is not authorization.

| Role | Typical access |
|---|---|
| Owner | Full access, financial settings, users, rates, reports, refunds |
| Admin/Manager | Products, stock, customers, billing, orders and approved reports |
| Cashier | POS, customer lookup, permitted payments and invoice printing |
| Inventory Staff | Product/stock operations within assigned permissions |
| Website Visitor | Public catalogue and customer checkout |
| System Worker | Limited service-to-service permissions only |

Suggested permission keys:

```text
item.read
item.write
stock.read
stock.receive
stock.adjust
rate.read
rate.write
customer.read
customer.write
invoice.create
invoice.read
invoice.cancel.request
invoice.cancel.approve
payment.record
payment.refund
order.read
order.fulfil
order.refund
report.sales.read
report.tax.read
audit.read
user.manage
settings.manage
```

Sensitive actions require audit records and, where configured, owner approval.

---

# 7. Frontend Requirements

## 7.1 Storefront Routes

```text
/
 /collections
 /collections/[slug]
 /product/[slug]
 /rates
 /about
 /contact
 /stores
 /checkout
 /checkout/success
 /order/status
 /privacy
 /terms
 /shipping
 /refund-policy
```

### Product Page

Show:
- Product name and SKU.
- Image gallery with zoom/swipe.
- Metal and purity.
- Gross, net and stone weight where approved for public display.
- Availability.
- Displayed price and currency.
- Price type: fixed or indicative.
- Rate effective/update timestamp if estimate is rate-based.
- Disclaimer and final quote terms.
- **Enquire on WhatsApp**.
- **Buy Now / Order Online** only when online sale is enabled.

### WhatsApp Enquiry

Generate the message on the server or safely on the client from public product data. URL-encode the complete message.

Include:
- Shop name.
- Product name and SKU.
- Product URL.
- Quantity.
- Displayed price and currency.
- Fixed/indicative price label.
- Metal, purity and weights.
- Price/rate timestamp where relevant.
- Availability/final quote disclaimer.
- Customer name, phone, optional email, requested quantity and fulfilment details, only after explicit consent.

Use a `wa.me` link with the configured shop number. Customer must manually review and send the order request. Do not claim the message was sent or the order was accepted merely because WhatsApp opened.

Do not include customer information without explicit consent. The product page must explain that WhatsApp is an unconfirmed order request and online payment is unavailable until a verified checkout flow exists.

## 7.2 Admin Screens

```text
/login
/admin
/admin/items
/admin/stock
/admin/rates
/admin/customers
/admin/pos
/admin/invoices
/admin/online-orders
/admin/payments
/admin/returns
/admin/reports
/admin/notifications
/admin/users
/admin/roles
/admin/settings
/admin/audit-logs
/admin/security
```

The admin screens are Next.js routes in the same web app as the storefront; they use the existing web server and the shared API, not a separate admin server.

Admin UI must include:
- Loading, empty, success and error states.
- Search, filters, pagination and useful sorting.
- Confirmation for destructive or financial actions.
- Responsive layout for desktop and tablet.
- Keyboard-accessible POS.
- Clear status labels and timestamps.
- No silent failures.

## 7.3 Design System

- Storefront: premium editorial jewellery aesthetic.
- Palette: warm ivory, deep charcoal, restrained champagne-gold accent.
- Headings: Cormorant Garamond or Playfair Display.
- Body: Inter or similar highly readable sans-serif.
- Admin/POS: neutral surfaces, high-contrast text and restrained accent.
- Consistent spacing rhythm and component states.
- Respect reduced-motion preference.
- Aim for WCAG 2.2 AA accessibility.
- Touch targets around 44px where practical.

Avoid excessive animations, distracting gradients and decorative UI that slows counter billing.

---

# 8. Product and Inventory Domain

## 8.1 Product Fields

At minimum:

```text
id
sku (unique)
slug (unique)
name
description
category_id
brand_id (nullable)
metal
purity
gross_weight
net_weight
stone_weight
stone_details
making_charge_mode
making_charge_value
huid_or_hallmark_reference
online_sale_enabled
website_visible
display_price
price_type (FIXED | INDICATIVE)
status
created_at
updated_at
```

Use exact decimal database types for weights. Define accepted input precision with the shop owner.

For individually traceable jewellery pieces, each physical item should have a unique stock identity/tag unless the owner approves a quantity-based variant model.

## 8.2 Stock Ledger

Use append-only stock movements:
- Opening stock.
- Purchase/receipt.
- Sale.
- Customer return.
- Exchange in/out.
- Damage/loss.
- Approved adjustment.
- Online order reservation/release.

Every movement must record item, quantity/weight, movement type, reference, reason, actor and timestamp.

Do not silently overwrite stock totals. Maintain a derived/current balance that can be reconciled against ledger movements.

Use database transactions and concurrency-safe stock checks to prevent overselling.

---

# 9. Metal Rate Management

- Authorized users can create daily rates for metal and purity.
- Store rate, unit, currency, source note, effective time, creator and created time.
- Rate history is append-only.
- Corrections create a new version and audit entry.
- Never change the rate snapshot of an issued invoice.
- Storefront must show the effective/updated timestamp.
- Do not describe a manually entered rate as a live market feed.

Support the approved shop configuration, such as 24K, 22K, 18K gold and silver. The actual purity list must be configurable.

---

# 10. Billing and Financial Calculation Engine

This is a high-risk domain. Implement a dedicated, independently tested calculation package.

## 10.1 Precision Rules

- Weight and quantity: integer milli-units stored as BSON `Long` (for example, 8.240 g is stored as 8240).
- Money: integer paise stored as BSON `Long`.
- Never use JavaScript floating-point arithmetic for financial calculations.
- Use a decimal arithmetic library.
- Persist calculation inputs, rate snapshots, rule/config version and computed components.

## 10.2 Configurable Components

The calculation engine must support:
- Metal value.
- Making charges: per gram, percentage or fixed.
- Stone charges/value.
- Discounts: fixed or percentage with limits and approvals.
- Tax components.
- Exchange metal credit/deduction.
- Advance adjustment.
- Split payments.
- Rounding.

Do not hard-code a universal GST rule. Jewellery classification, tax base, applicable rate, invoice wording and job-work cases must be approved by the shop's accountant.

Do not invent rounding rules. Obtain written sign-off and at least 20 anonymised sample bills with expected totals.

## 10.3 Immutable Invoice

Once issued:
- Invoice number and financial snapshot cannot be edited or deleted.
- Reprint must be marked as duplicate/reprint where required.
- Corrections use approved cancellation, return or credit-note workflows.
- Old invoices must never be recalculated using today's rates or settings.

---

# 11. Customer Checkout and Online Orders

## 11.1 Checkout Fields

Collect only necessary details:
- Customer name.
- Mobile number.
- Email (optional, if required).
- Delivery address or pickup selection.
- Delivery instructions (optional).
- Terms/privacy consent.
- Marketing consent separately and optionally.

Show order summary, quantity, item subtotal, approved taxes, delivery fee, discount, total, currency and price-lock validity before payment.

## 11.2 Order Creation

Recommended flow:

1. Frontend sends product IDs, quantities and customer checkout details.
2. Backend validates product online-sale status.
3. Backend checks available-to-sell stock.
4. Backend calculates price and tax from trusted database/configuration.
5. Backend creates a pending order and stock reservation.
6. Backend creates a payment order with the payment gateway.
7. Frontend opens the gateway checkout using the returned public checkout data.
8. Gateway sends a signed webhook to backend.
9. Backend verifies signature and fetches/validates payment status as required by provider.
10. Backend idempotently updates payment and order state.
11. Backend commits stock/order state and writes an owner notification to the outbox.
12. Worker sends WhatsApp notification and records provider response.

Never expose secret keys or webhook secrets in frontend bundles.

## 11.3 Payment States

Support at least:

```text
CREATED
PENDING
AUTHORIZED
PAID
FAILED
CANCELLED
REFUND_PENDING
PARTIALLY_REFUNDED
REFUNDED
```

Only verified captured/successful payment can transition the order to `PAID`, according to the selected gateway's documented payment semantics.

## 11.4 Stock Reservation

- Reserve stock transactionally when checkout begins.
- Reservation has configured expiry.
- Release unpaid/expired reservations safely.
- Recheck stock on payment confirmation.
- Define policy for delayed payment after reservation expiry.
- Prevent duplicate payment webhooks from creating duplicate sales or alerts.

## 11.5 Owner WhatsApp Notification After Verified Payment

After verified payment, send an automated WhatsApp message to the configured owner/business number.

Include:
- Order number.
- Verified payment status and payment reference.
- Customer name and mobile.
- Item name and SKU.
- Quantity.
- Metal, purity and weights.
- Product image/link.
- Unit price, subtotal, discount, tax, delivery fee and total paid.
- Delivery/pickup selection and address when needed for fulfilment.
- Order timestamp.

Suggested message:

```text
NEW PAID ORDER

Order: ORD-10025
Payment: PAID
Payment Ref: gateway_reference

Customer: Customer Name
Mobile: Customer Mobile

Item: 22K Gold Ring
SKU: GR-1025
Quantity: 1
Weight: 5.200 g

Total Paid: ₹45,000.00
Fulfilment: Delivery

ACTION REQUIRED:
1. Verify the order in the admin dashboard.
2. Locate and prepare the item.
3. Contact the customer.
4. Arrange delivery or pickup.
```

Owner WhatsApp number must be stored in protected settings, not hard-coded.

Use WhatsApp Business Platform Cloud API or an approved provider. Complete business verification/template setup where required. If the provider is unavailable, retain the paid order and show an admin alert/manual contact fallback. WhatsApp outage must never lose an order.

Use queue retries, notification logs and idempotency so duplicate webhooks do not send duplicate owner alerts.

## 11.6 Order Fulfilment States

```text
PENDING_PAYMENT
PAID
PREPARING
READY
DISPATCHED
DELIVERED
COLLECTED
CANCELLED
REFUND_PENDING
REFUNDED
```

Define allowed transitions and audit every transition. Do not permit arbitrary status changes.

Admin order detail must show customer, item, quantity, payment, total, fulfilment address/method, timeline, notification state, assigned staff and internal notes.

---

# 12. Payment Gateway Integration

Use Razorpay or another provider approved by the business.

Requirements:
- Test and live credentials kept separately.
- Create payment orders only from backend.
- Verify webhook signatures using raw request body as required by provider.
- Validate amount, currency, order reference and payment reference.
- Handle duplicate/out-of-order webhooks.
- Store provider event IDs and processing result.
- Use idempotent payment/order transitions.
- Implement refund API only after owner authorization and provider confirmation.
- Reconcile gateway transactions against internal records.
- Never store card number, CVV, UPI PIN or net-banking credentials.
- Do not log secret keys or full sensitive payment payloads.

Before launch, complete gateway KYC/merchant onboarding and configure the production webhook URL.

---

# 13. WhatsApp and Email Notifications

## 13.1 WhatsApp

Two different WhatsApp functions exist:

1. **Customer-initiated enquiry:** pre-filled `wa.me` link; customer manually sends.
2. **System-generated owner alert:** automated message after verified paid online order through approved WhatsApp Business API/provider.

Do not confuse the two flows.

Store:
- Message type.
- Order/invoice reference.
- Masked destination.
- Provider message ID.
- Status.
- Retry count.
- Last error code.
- Created/sent/delivered timestamps where available.

## 13.2 Email

- Use verified sender domain.
- Send asynchronously.
- Retry transient errors.
- Log delivery status.
- Separate transactional messages from marketing messages.
- Do not send marketing messages without recorded consent.

---

# 14. POS and Invoice Management

POS must support:
- Item search by name, SKU, tag or barcode.
- Stock availability.
- Customer selection or quick customer creation.
- Cart and line-item adjustments by permission.
- Rate snapshot.
- Making/stone/discount/tax/exchange components.
- Estimate/quotation.
- Hold/resume.
- Advance booking and rate lock with expiry rules.
- Cash, UPI, card, bank, advance and split tender.
- Partial payment and due balance.
- Invoice generation and printing.
- Return, exchange, credit note and cancellation approval.

Invoice PDF:
- Shop legal/business details.
- GST details only as configured and approved.
- Invoice number/date.
- Customer details.
- Item details, weights, purity and hallmark/HUID reference.
- Rate snapshot and charge breakdown.
- Tax, discount and exchange.
- Payment methods and amounts.
- Paid/due totals.
- Terms and authorized signatory area.

Support A4 and 80mm thermal formats. Test with actual printer models, browsers and operating systems.

---

# 15. Database Model

Use Prisma's MongoDB connector, ObjectId document IDs, unique indexes, and `prisma db push` for schema synchronization. Critical multi-document writes require a replica set and MongoDB transactions. The following is the minimum conceptual model; refine relations and field types during implementation. MongoDB does not enforce foreign keys, so validate references in application services.

## 15.1 Core Tables

```text
users
roles
permissions
user_roles
role_permissions
shop_settings
store_locations

categories
brands
items
item_images

stock_movements
stock_balances
stock_reservations

metal_rates

customers
customer_addresses
customer_consents

estimates
invoices
invoice_items
invoice_payments
exchange_items
returns
credit_notes

orders
order_items
online_payments
payment_webhook_events
order_status_history

notification_outbox
notification_logs
whatsapp_logs
email_logs

tax_settings
bill_series
audit_logs
```

## 15.2 Important Constraints

- Unique SKU and product slug.
- Unique invoice/order numbers within configured series.
- Foreign keys for all business references.
- Non-negative quantity and valid weight constraints.
- Unique gateway payment/event IDs where applicable.
- Unique idempotency keys for sensitive operations.
- Index catalogue filters, order status/date, invoice date/number, customer phone and stock lookups.
- Use soft deletion only for appropriate master data; never delete financial history.
- Store immutable invoice/order snapshots.

---

# 16. REST API Contract

All routes are prefixed with `/api/v1`.

## 16.1 Authentication

```http
POST /auth/login
POST /auth/refresh
POST /auth/logout
GET  /auth/me
POST /auth/forgot-password
POST /auth/reset-password
```

Use secure session/refresh-token design, rate limiting and revocation. Prefer secure, HttpOnly, SameSite cookies for browser sessions where architecture permits. Protect against CSRF when cookie authentication is used.

## 16.2 Public Catalogue

```http
GET /public/categories
GET /public/brands
GET /public/items
GET /public/items/:slug
GET /public/rates/current
GET /public/stores
POST /public/contact
```

Return only fields approved for public display. Never expose internal cost, margin, supplier or private stock notes.

## 16.3 Products and Inventory

```http
GET    /items
POST   /items
GET    /items/:id
PATCH  /items/:id
POST   /items/:id/images
DELETE /items/:id/images/:imageId

GET  /stock
POST /stock/receipts
POST /stock/adjustments
GET  /stock/movements
POST /stock/audits
```

## 16.4 Rates and Customers

```http
GET  /rates/current
GET  /rates/history
POST /rates

GET  /customers
POST /customers
GET  /customers/:id
PATCH /customers/:id
GET  /customers/:id/ledger
```

## 16.5 POS and Billing

```http
POST /estimates
POST /estimates/:id/hold
POST /estimates/:id/resume
POST /invoices/preview
POST /invoices
GET  /invoices
GET  /invoices/:id
POST /invoices/:id/payments
POST /invoices/:id/share-link
POST /invoices/:id/email
POST /returns
POST /credit-notes
POST /invoices/:id/cancellation-requests
```

## 16.6 Online Orders and Payments

```http
POST  /orders
GET   /orders/:publicOrderToken/status
POST  /payments/create-order
POST  /payments/webhook
GET   /admin/orders
GET   /admin/orders/:id
PATCH /admin/orders/:id/status
POST  /admin/orders/:id/contact-link
POST  /admin/orders/:id/refund
```

Public order status must use a high-entropy token or authenticated customer access; do not expose sequential IDs as authorization.

## 16.7 Reports and Audit

```http
GET /reports/sales
GET /reports/collections
GET /reports/dues
GET /reports/stock
GET /reports/tax-summary
GET /audit-logs
GET /notifications
```

Every protected endpoint must enforce permissions server-side.

---

# 17. Security and Privacy

Production security is mandatory.

- Hash passwords using Argon2id or a current secure password-hashing standard.
- Use MFA for owner/admin accounts where feasible.
- Enforce RBAC on backend endpoints and service operations.
- Rate-limit login, OTP, checkout and public contact endpoints.
- Validate and sanitize inputs.
- Prevent SQL injection, XSS, CSRF, SSRF and IDOR.
- Use secure headers and strict CORS allow-lists.
- Validate uploaded file type, size and content; use randomized object keys.
- Keep private documents in private storage and use expiring signed URLs.
- Encrypt data in transit and use managed encryption at rest.
- Keep secrets in a secret manager/environment, never source control.
- Redact PII/payment data from logs.
- Maintain audit logs for financial, inventory, access and settings changes.
- Define retention, deletion and consent policies.
- Collect only necessary personal information.
- Separate transactional communication consent from marketing consent.
- Do not store card number, CVV, UPI PIN or bank credentials.

Conduct dependency, secret and vulnerability scans before release.

---

# 18. Environment Configuration

Create `.env.example` with placeholders only. Never commit real secrets.

```dotenv
NODE_ENV=development
APP_ENV=local
API_PORT=4000
API_BASE_URL=http://localhost:4000
STOREFRONT_URL=http://localhost:3000
ADMIN_URL=http://localhost:3000/admin

DATABASE_URL=mongodb://localhost:27017/jewellery?replicaSet=rs0&directConnection=true
REDIS_URL=redis://localhost:6379

JWT_ACCESS_SECRET=replace_me
JWT_REFRESH_SECRET=replace_me
SESSION_SECRET=replace_me

STORAGE_ENDPOINT=
STORAGE_REGION=
STORAGE_BUCKET=
STORAGE_ACCESS_KEY=
STORAGE_SECRET_KEY=
STORAGE_PUBLIC_BASE_URL=

SHOP_PUBLIC_NAME=
SHOP_PUBLIC_DIRECTOR=
SHOP_PUBLIC_ADDRESS=
SHOP_PUBLIC_PHONE=
SHOP_PUBLIC_HOURS=
SHOP_WHATSAPP_NUMBER=

PAYMENT_PROVIDER=razorpay
PAYMENT_KEY_ID=
PAYMENT_KEY_SECRET=
PAYMENT_WEBHOOK_SECRET=

WHATSAPP_PROVIDER=cloud_api
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
OWNER_WHATSAPP_NUMBER=

EMAIL_PROVIDER=
EMAIL_FROM=
EMAIL_API_KEY=

SENTRY_DSN=
```

Add separate environment files/secrets for local, test, staging and production. Validate required environment variables at application startup. Never use production secrets in local development.

---

# 19. Local Development Setup

Prerequisites:
- Node.js LTS supported by the chosen framework versions.
- npm 10+.
- Docker and Docker Compose.
- MongoDB replica set and Redis (Docker Compose is recommended locally).

Commands for this repository:

```powershell
npm install
docker compose up -d mongo redis
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Suggested root scripts:

```json
{
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "test:e2e": "turbo test:e2e",
    "db:generate": "npm run db:generate --workspace @jewellery/api",
    "db:push": "npm run db:push --workspace @jewellery/api",
    "db:seed": "npm run db:seed --workspace @jewellery/api"
  }
}
```

The implementation team must ensure scripts actually work; do not leave README commands disconnected from package scripts.

---

# 20. Testing and Quality Gates

## 20.1 Unit Tests

Test:
- Metal value and purity calculations.
- Making charge modes.
- Stone charge handling.
- Discount limits and approval.
- Tax configuration.
- Exchange credit.
- Rounding.
- Split/partial payment.
- Invoice state transitions.
- Order/payment state transitions.
- Stock reservation and release.
- Permission policies.
- WhatsApp message construction.

## 20.2 Integration Tests

Test:
- Database transaction rollback.
- Concurrent stock reservation.
- Invoice numbering concurrency.
- Payment webhook signature and idempotency.
- Duplicate and out-of-order webhook handling.
- Notification outbox retries.
- Object storage upload and signed URL.
- Refund state reconciliation.

## 20.3 End-to-End Tests

Required flows:

1. Admin login and role enforcement.
2. Create product and upload images.
3. Receive stock and enter metal rate.
4. Product appears correctly on storefront.
5. Customer WhatsApp enquiry opens with complete product details.
6. Customer checkout creates a pending order.
7. Failed payment does not mark order paid or notify owner as paid.
8. Verified successful payment marks order paid exactly once.
9. Owner notification is queued and delivered/retried.
10. Admin fulfils order and updates status.
11. POS invoice and split payment.
12. Invoice PDF and print.
13. Return/credit note and stock update.
14. Reports reflect correct transactions.

## 20.4 Production Release Gates

Do not launch until:
- All critical tests pass.
- Billing rules are signed off by owner/accountant.
- Sample bill totals match approved expected results.
- Payment gateway live verification is complete.
- Webhook signature and idempotency tests pass.
- WhatsApp business/provider setup is complete.
- Backup and restore test passes.
- Monitoring and alerting are active.
- No critical/high unresolved security issue remains.
- Owner UAT sign-off is documented.

---

# 21. Deployment and Operations

Recommended production topology:

```text
Internet
   |
CDN / WAF / TLS
   |
   +---- Web App (Next.js storefront and /admin routes)
   |
   +---- Backend API (NestJS)
              |
              +---- MongoDB replica set
              +---- Redis / BullMQ workers
              +---- Object storage
              +---- Payment gateway
              +---- WhatsApp provider
              +---- Email provider
```

Production requirements:
- HTTPS everywhere.
- Separate staging and production.
- Automated CI checks: lint, typecheck, tests, build and security scan.
- Reviewed MongoDB schema-sync and backup/restore rollback plan.
- Health/readiness endpoints.
- Structured logs with request IDs.
- Error and uptime monitoring.
- Queue depth/failure alerts.
- Database automated backups and point-in-time recovery where available.
- Regular restore drills.
- Documented incident response and key rotation.
- RPO/RTO approved by business owner; proposed initial targets must be validated against infrastructure and budget.

Do not deploy a single shared development database as production.

## 21.1 Vercel Storefront + Render API + MongoDB Atlas

This repository is a monorepo. Deploy the Next.js storefront to Vercel and the existing NestJS API as a Docker web service on Render. Use a dedicated MongoDB Atlas replica set for production; do not point production at the local development database.

### Prepare MongoDB Atlas

1. Create a production cluster and a database user with a strong generated password.
2. Allow network access from the Render service using Render's documented outbound IP ranges or a private networking option. Avoid opening Atlas to all IPs unless there is no narrower supported option.
3. Copy the Atlas connection string and select the `jewellery` database. Store it as the Render `DATABASE_URL` secret; never commit or paste it into source files.
4. After the API service has its database secret, run Prisma schema synchronization once from a trusted environment with the production `DATABASE_URL`:

   ```powershell
   npm run db:push
   ```

   Review schema changes and confirm the target is the production Atlas database before running this command.

### Deploy the API on Render

1. Connect the GitHub repository to Render and create a Blueprint from the root `render.yaml`.
2. Set `DATABASE_URL` to the Atlas connection string.
3. After the first Vercel deployment, set `WEB_ORIGIN` to the exact HTTPS origin of the production storefront (for example, `https://shop.example.com`, with no trailing slash).
4. Deploy the service and confirm its `/api/v1/health` check reports both API and database as healthy.

The Blueprint generates `JWT_ACCESS_SECRET` and sets the public S.P Jwellers profile. Do not copy production secrets into local `.env` files or source control.

The API imports `@jewellery/billing-engine` through the root npm workspace. Its `prebuild` and `pretypecheck` scripts compile that package before Nest/TypeScript resolve its `dist` entry points. Keep dependency installation at the monorepo root (`npm ci`) when building the API; do not install `apps/api` as an isolated package.

### Deploy the storefront on Vercel

1. Import the GitHub repository as a new Vercel project.
2. Set **Root Directory** to `apps/web`; use the Next.js framework preset and `npm run build` as the build command. Keep Vercel's detected npm workspace install configuration.
3. Configure these production environment variables:

   ```dotenv
   NEXT_PUBLIC_API_URL=/api/v1
   API_PROXY_URL=https://<your-render-api-host>
   API_INTERNAL_URL=https://<your-render-api-host>/api/v1
   NEXT_PUBLIC_SITE_URL=https://<your-production-storefront-domain>
   ```

   `API_PROXY_URL` is the API origin only, without `/api/v1`. The Next.js rewrite proxies browser API calls through the storefront domain so the API's secure, same-site authentication cookies continue to work.
4. Deploy and confirm the storefront, sign-in page, catalogue, product page and `/api/v1/health` proxy.
5. Add the final Vercel production domain to Render's `WEB_ORIGIN`, then redeploy the API. If the storefront domain changes, update `WEB_ORIGIN` and `NEXT_PUBLIC_SITE_URL`.

Configure preview deployments separately. The API only accepts origins listed in `WEB_ORIGIN`; do not broaden production CORS to arbitrary origins. Keep payment processing disabled until real gateway credentials, webhook verification and owner acceptance testing are complete.

---

# 22. Reports

V1 reports:
- Daily/monthly sales.
- Collections by payment method.
- Outstanding dues.
- Online order sales and payment status.
- Refunds and cancellations.
- Discount report.
- Stock on hand and stock movement.
- Stock valuation (based on explicitly approved valuation method).
- Metal exchange summary.
- Item-wise sales.
- Customer purchase history.
- Tax summary based on accountant-approved rules.
- Day-end closing.

Reports must enforce permissions, timezone, date filters and export audit. Large exports should run asynchronously.

---

# 23. Acceptance Criteria

V1 is accepted only when all of the following are true:

### Customer Website
- Responsive and usable on common mobile and desktop browsers.
- Catalogue and product details load from backend.
- Only public-approved fields are exposed.
- Rate and price labels are clear.
- WhatsApp enquiry includes correct selected item details and displayed price.
- Online checkout validates stock and server-calculated amount.

### Online Payment
- Gateway order is created by backend.
- Payment status is verified through signed webhook/provider verification.
- A failed/pending payment never triggers a paid-order alert.
- Duplicate webhook does not duplicate order, stock deduction or notification.
- Verified successful payment creates one paid order.
- Owner WhatsApp alert contains correct order/customer/item/amount details.
- WhatsApp outage does not lose the paid order.

### Admin/POS
- Role restrictions work at API level.
- Products, stock and rates are manageable.
- POS calculations match signed-off sample bills.
- Invoice is immutable after issue.
- Payment, refund, return and stock changes are traceable.
- Reports reconcile with underlying records.

### Operations
- Backups and restore are proven.
- Monitoring and alerts work.
- Deployment and rollback instructions exist.
- Source code, database schema, tests and API documentation are handed over.

---

# 24. Required Business Inputs Before Production

The development team must obtain and document:

1. Shop legal name, address, logo, phone and business hours.
2. GST registration and accountant-approved tax configuration, if applicable.
3. Invoice numbering and invoice terms.
4. Gold/silver purity and rate units.
5. Making charge methods and exact calculation rules.
6. Stone pricing and weight treatment.
7. Discount limits and approval policy.
8. Exchange rules and metal valuation.
9. Rounding policy.
10. Product and opening-stock data.
11. Product photos and public visibility approvals.
12. Payment gateway merchant account and KYC.
13. Payment gateway webhook credentials and production endpoint.
14. WhatsApp Business account/provider, owner number and approved templates.
15. Delivery zones, charges, pickup and shipping policies.
16. Cancellation/refund policy.
17. Customer data/privacy and consent wording.
18. Printer/scanner models for POS hardware testing.
19. Hosting, backup, RPO/RTO and operational ownership.

Do not fabricate these values. Use clearly marked development seed data until the owner provides approved production data.

---

# 25. Delivery Plan

| Stage | Deliverable | Exit condition |
|---|---|---|
| 0. Discovery | Workflows, UI, business rules and sample bills | Owner approval |
| 1. Foundation | Monorepo, auth, RBAC, database, CI | Secure staging build |
| 2. Catalogue and inventory | Products, images, stock ledger, rates | Stock reconciliation tests |
| 3. Billing and customers | POS, calculation engine, invoices, payments | Sample bill parity |
| 4. Storefront | SEO catalogue, product pages, rates, enquiry | Responsive UAT |
| 5. Online commerce | Checkout, gateway, webhook, reservations, WhatsApp alert | Payment lifecycle tests |
| 6. Admin operations | Orders, fulfilment, reports, audit, notifications | Role and workflow UAT |
| 7. Production launch | Migration, training, backup, monitoring | Signed go-live approval |

The schedule should be estimated after repository review and discovery. Do not promise a production launch date before billing rules, gateway onboarding and WhatsApp setup are known.

---

# 26. Instructions for AI Coding Agents

When using this README as a coding-agent instruction:

1. Inspect the complete existing repository before modifying files.
2. Report the existing stack, structure, working features and risks.
3. Propose a phased implementation plan and identify missing business inputs.
4. Preserve working code; do not rewrite the repository without justification.
5. Implement the backend and frontend as a connected system.
6. Create database schema and verified MongoDB replica-set setup before building dependent screens.
7. Use shared contracts and generated API types where possible.
8. Implement domain rules in backend services/packages, not UI components.
9. Implement exact decimal financial calculations and tests first.
10. Add RBAC to every protected endpoint.
11. Implement payment webhook verification and idempotency before enabling checkout.
12. Implement WhatsApp enquiry and paid-order alert as two distinct flows.
13. Add tests alongside each feature; do not defer all testing to the end.
14. Use seed data only for development/demo; label it clearly.
15. Never hard-code secrets, owner numbers, tax rules or real customer data.
16. Do not mark a feature complete when it is only a visual mock.
17. Keep `README.md`, `.env.example`, OpenAPI docs and deployment docs updated.
18. At the end of each phase, report files changed, commands run, test results and known gaps.
19. Never claim production-ready until all release gates in this README are satisfied.

## Definition of Done for Every Feature

A feature is complete only when it has:
- Frontend UI and all relevant states.
- Backend endpoint/service.
- Input validation.
- Authentication and permission checks where required.
- MongoDB persistence and reviewed schema/data migration if needed.
- Error handling and audit trail where appropriate.
- Unit/integration/E2E tests appropriate to risk.
- API and user documentation.
- No placeholder buttons or fake success states.

---

# 27. Final Product Principle

The platform must be reliable for real jewellery business operations. Billing accuracy, inventory integrity, payment verification, customer privacy, auditability and recoverability take priority over visual effects or rapid feature count.

**Do not launch with unapproved tax/calculation rules, unverified payment handling, missing backups or untested role restrictions.**
