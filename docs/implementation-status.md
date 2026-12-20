# Implementation Status

Updated: 2026-12-20

| Phase | State | Evidence / remaining work |
|---|---|---|
| 0. Foundation | Partial | npm workspaces, API/web Dockerfiles, MongoDB replica-set Compose, env template, CI workflow and docs are present. Compose YAML parses; Docker is unavailable for runtime verification. |
| 1. Persistence/API | In progress | Switched Prisma to MongoDB ObjectIds, unique indexes and fixed-point BSON Long values; Mongo replica-set Compose and `db push` setup added. Schema validation, client generation, `db push` and seed pass against an isolated single-node replica set. Broader integration and concurrency tests remain. |
| 2. Auth/RBAC | Partial | Argon2 login, rotating hashed refresh sessions, CSRF, DB permission checks, owner user administration, session-bound access tokens and password change with global session revocation. Password recovery/MFA and lockout/security integration tests remain. |
| 3. Catalogue and public storefront | Partial | Public database projections, item administration, responsive shared storefront chrome, S.P Jwellers branding, homepage, catalogue filters/sorting/pagination, product details, product quick view, guest cart/wishlist, custom jewellery enquiry form and public information routes are implemented. Guest cart data remains browser-local and is not an authoritative order. Category/brand administration, secure image/object-storage handling, SEO metadata, and sales-based popularity data remain. |
| 4. Inventory/rates | Partial | Append-only stock movements, fixed-point balances and bounded optimistic transaction retries replace PostgreSQL advisory locking; rate history and stock/rates admin screens are implemented. Live concurrency tests, stock audits/reservations and sale integration remain. |
| 5. Billing/POS | Partial | Exact-decimal paise billing engine and unit tests are implemented. Invoice lifecycle, POS, payments, PDF and accountant rule approval are still required; invoice issuance remains explicitly blocked. |
| 6. WhatsApp order request | Partial | Product, guest-checkout and custom-jewellery enquiry pages collect customer/item details with consent, then redirect to a prefilled WhatsApp request for manual review. Custom requests include design, metal, size, gemstone, budget and timing preferences. Opening WhatsApp does not create or confirm an order. |
| 7. Online checkout | Not implemented | Pay now is visibly disabled; no payment is accepted. Need stock reservation/order, gateway adapter/webhook verification, outbox worker, notification and fulfilment flows before enabling it. |
| 8. Reports/operations | Not implemented | Reports, exports, email, worker, notifications and audit search remain. |
| 9. Production hardening | Not implemented | CI, deployment, backup/restore test, monitoring, security/load/E2E tests, secrets and UAT remain. |

## Latest local verification

- Prisma MongoDB schema validation/client generation and `npm run db:push`: passed against an isolated single-node replica set on port 27018.
- `npm run db:seed`: passed; development catalogue, stock and visibly marked sample rates were created. Seed relation writes use idempotent upserts because Prisma MongoDB does not support `createMany({ skipDuplicates: true })`.
- `npm run typecheck`: passed across billing, API and web.
- `npm run lint`: passed with 14 warnings and no errors (mostly `<img>` optimization notices; admin/login warnings are pre-existing).
- API and billing-engine workspace tests passed: 9 tests total (fixed-point, stock-balance and billing-engine unit tests). An earlier root `npm test` attempt stopped at Prisma client generation with a Windows `EPERM` rename on `query_engine-windows.dll.node`; workspace test commands pass using the generated client.
- API dev server is running on port 4000; `/api/v1/health`, public catalogue and product details respond successfully with MongoDB ready. Runtime startup also exposed and fixed missing auth-module dependencies in protected feature modules.
- The public shop profile now serves the configured name, director, phone, WhatsApp number and address; those fields were checked through the public API and storefront.
- Storefront pages respond on port 3000. Guest checkout and product WhatsApp requests are available; Pay now remains disabled because there is no verified online payment/order flow.
- All 21 checked public routes, including `/custom-order`, returned HTTP 200. The custom enquiry page rendered its design and customer fields, WhatsApp CTA and general contact link. Browser checks covered catalogue search/category/material/price filtering, cart quantity and removal, wishlist, quick view, image zoom, recently viewed, mobile navigation/search and product WhatsApp redirect data.
- Responsive viewport checks at 375, 768 and 1280 pixels found no horizontal overflow after correcting the narrow-screen rate strip.
- Bestseller ranking, verified customer reviews, Instagram feed, newsletter subscription, delivery PIN checking, public order tracking and order details are not enabled because their data/services or public APIs are absent. Do not populate them with fabricated information.
- The pre-existing standalone MongoDB on port 27017 was not modified. The test replica-set data and process are isolated to the current session. Only public shop profile keys were changed in the existing root `.env`; other settings were preserved.
- Compose YAML parses. Docker is unavailable. A full Next production build has not been rerun while the existing dev server holds `.next`.
- npm install previously reported Node engine warnings and 10 dependency audit findings; audit findings remain untriaged.

No phase is declared production-complete. Production release remains blocked on business rule sign-off, payment/webhook and worker implementations, database integration tests, backup/restore drills, deployment and UAT.
