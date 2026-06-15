# ChurchKE ERP

ChurchKE ERP is a commercial SaaS foundation for multi-tenant church administration, treasury, accounting, fundraising, communications, attendance, and member self-service.

## Workspace

- `apps/web`: Next.js 15, React 19, TypeScript, Ant Design, React Query, Zustand, Ant Design Charts.
- `apps/api`: NestJS, Prisma, PostgreSQL, JWT/OAuth/MFA-ready backend.
- `docs`: Architecture, API, security, and user/admin documentation.
- `infra`: Docker, Kubernetes, NGINX, and deployment manifests.

## Quick Start

### Local Postgres

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run prisma:generate
npm run db:setup
npm run dev:api
npm run dev
```

By default `apps/api/.env` uses a local Postgres URL:

```bash
DATABASE_URL="postgresql://churchke:churchke@localhost:5432/churchke?schema=public"
```

Create the `churchke` database and user in your local Postgres, or update `DATABASE_URL` to match your existing local user, password, host, port, and database.

The seed creates a demo tenant with `treasurer@churchke.test` and `admin@churchke.test`. Both use the local password `ChurchKE123!`. The web app can sign in with these users or request a demo token during development.

### Optional Docker

Docker is only needed if you want the bundled Postgres/API/web containers:

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

## Enterprise Scope

The platform models Division -> Union -> Conference/Mission -> District -> Church -> Department -> Member, with RBAC, audit logs, financial controls, fund accounting, M-Pesa reconciliation, communication delivery tracking, and management dashboards.
