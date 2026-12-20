# Implementation Plan

## Repository assessment

The starting repository contained only a Next.js storefront prototype under `apps/web`, with product and rate arrays embedded in TypeScript. It had no persistent database, API service, authentication, inventory transactions, billing domain, integration adapters, or tests for business behavior. Node.js is 22.17.0; Docker and pnpm were not available during the initial implementation.

## Target architecture

- `apps/web`: preserve the existing Next.js storefront and evolve it to consume the API.
- `apps/api`: NestJS modular REST API with MongoDB/Prisma 6.19 as the source of truth.
- MongoDB replica set: ObjectId documents, unique indexes, multi-document transactions, and fixed-point BSON `Long` values for weight, quantity, and paise.
- Redis/BullMQ: intended for async notifications and exports; not wired until worker/provider configuration is available.
- Payment and WhatsApp integrations: disabled without merchant credentials and signed-off policies.

## Ordered implementation phases

1. Foundation: npm workspaces, strict TypeScript, env template, Docker Compose, API health, OpenAPI, CI.
2. Persistence/security: MongoDB Prisma schema/schema sync/seed, password sessions, role-permission authorization, audit.
3. Catalogue: database-backed product/category/brand administration, public projections and SEO pages.
4. Inventory/rates: append-only movements, concurrency protection and immutable rate history.
5. Customers/billing/POS: exact decimal domain engine, rules approval, invoice/payment transactions and PDF.
6. Storefront enquiry and online checkout: safe WhatsApp link and verified gateway/webhook lifecycle.
7. Operations: fulfilment, notifications/outbox, reports, exports, backups/restore and runbooks.
8. Hardening: CI, end-to-end testing, security/load testing, production deployment and UAT.

## Risks and required decisions

- Accountant-approved tax, calculation, making-charge, discount, exchange and rounding policies plus at least 20 expected-total examples.
- Shop identity, invoice series, permissions by staff role, item/stock data, delivery and refund policies.
- Payment merchant account and webhook secrets; WhatsApp Business account, approved templates and destination; storage/email provider credentials.
- Production hosting, TLS/CORS origins, secrets manager, backup retention, RPO/RTO, printer validation, owner UAT and security review.
- This plan is not a declaration that V1 is production-ready. Phases 5-8 and live integrations remain release blockers until completed and verified.
