# Local Development

## Requirements

- Node.js 22 LTS (22.18+ recommended for current transitive tooling).
- npm 10+.
- Docker Desktop with Docker Compose for a local MongoDB 7 single-node replica set and Redis 7.

## Setup

From the repository root in PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set a random `JWT_ACCESS_SECRET` with at least 32 bytes and a unique `SEED_OWNER_PASSWORD` with at least 16 characters. Keep `.env` private. The sample MongoDB URI is for local development only.

```powershell
npm ci
docker compose up -d mongo redis
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

- Storefront: `http://localhost:3000`
- API health: `http://localhost:4000/api/v1/health`
- Swagger: `http://localhost:4000/api/docs`
- Staff login: `http://localhost:3000/login`

The development seed creates Owner, Manager, Cashier and Inventory roles; if `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` are set it creates that owner account. It also creates visibly marked sample catalogue/rate/stock records. Never use sample rates or data for real billing.

MongoDB transactions require the configured replica set. `db:push` synchronizes the Prisma schema; it does not migrate PostgreSQL data or provide migration history. Back up existing data and use a reviewed export/import plan before changing an already-used database. For production, use MongoDB Atlas or another secured replica-set deployment and a managed backup/PITR policy.

To run the containerized local stack instead, set a real local `JWT_ACCESS_SECRET` in `.env`, then run `docker compose up --build`. This Compose setup uses the development database password and is not a production deployment template.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

The API health check verifies MongoDB connectivity. Billing previews are non-binding and invoice issuance is intentionally disabled until the shop/accountant policy and sample-bill parity gate are complete. Online payments and automated WhatsApp notifications are not enabled.
