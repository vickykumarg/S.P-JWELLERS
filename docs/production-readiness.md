# Production Readiness and Operations

## Current status: NOT READY

The codebase now contains the storefront, NestJS API foundation, MongoDB/Prisma schema, role/permission authentication, public catalogue APIs, item/category/brand maintenance, stock receipts/adjustments, manual rate history, customer records, a decimal calculation package, a non-binding invoice preview, contact enquiry persistence, and local container definitions.

The application must not be used for production transactions until all blockers below are closed and independently verified.

## Release blockers

- Accountant/owner approval for GST, price lock, making-charge semantics, discounts, exchange, rounding, numbering, cancellation/returns and invoice terms. Collect at least 20 expected-total bills and assert paise-exact results.
- Implement transactional invoice issuance, immutable snapshots, payment posting/splits/dues, invoice PDF/A4/80mm printing, cancellation/return/credit notes and complete stock reconciliation.
- Build secure online checkout, time-bounded reservations, approved payment-provider order creation, raw-body signature verification, provider reconciliation, idempotency/replay tests, refunds and order fulfilment transitions.
- Add the transactional outbox worker, BullMQ/Redis operations, configured WhatsApp Business API and transactional email providers, retries and operator fallback.
- Complete user/role administration and account recovery/MFA policy; review session/CSRF/RBAC behavior with integration tests.
- Replace development sample catalogue records and demo shop details with owner-approved data. Finish secure object-storage uploads and removal.
- Implement reports, filters/exports, audit search and complete admin screens.
- Configure and exercise offsite encrypted backups and restore drills. The current compose config has local services only and no production backup automation.
- Set up staging/production infrastructure, TLS/WAF/CORS policy, secrets management/rotation, monitoring, alerts, MongoDB schema rollout/restore runbooks and load tests.
- Complete Playwright E2E, database integration, concurrency, payment webhook, permissions and security tests; resolve dependency audit findings.
- Owner/accountant UAT, real printer verification, legal privacy/terms/shipping/refund review and signed launch approval.

## Backup outline (not automated)

Production backups must use managed MongoDB Atlas backup/PITR or an approved encrypted offsite process. Example Linux command using `mongodump`, `age`, and an already-provisioned recipient key:

```sh
mongodump --uri "$DATABASE_URL" --archive --gzip | age --recipient "$BACKUP_AGE_RECIPIENT" > "jewellery-$(date -u +%Y%m%dT%H%M%SZ).archive.gz.age"
```

Restore only into a separately isolated recovery database after decrypting with an authorized private key (for example, pipe to `mongorestore --uri "$RECOVERY_DATABASE_URL" --archive --gzip`). Record restore duration, collection-count reconciliation and data-loss window. This command is a procedure example, not evidence that backup/restore has been configured or tested.
