# System Architecture

## Overview

ChurchKE ERP is a multi-tenant SaaS platform with a Next.js web client, NestJS API, PostgreSQL database, Prisma ORM, and external adapters for M-Pesa, WhatsApp, SMS, email, Google Calendar, and Google Maps.

## Tenancy Model

Every transactional table includes `tenantId`. Organizational scope is modeled through `OrgUnit`:

Division -> Union -> Conference/Mission -> District -> Church -> Department -> Member

Access decisions combine:

- Tenant isolation through JWT `tenantId`.
- Role permissions through `Role.permissions`.
- Optional `UserRole.orgUnitId` scoping for conference, district, church, and department-level users.
- Audit logging for financial, profile, role, and configuration changes.

## Core Services

- Membership: registrations, family grouping, baptism and marriage records, transfers, skills, visitors, new converts, elders, deacons.
- Treasury: cash, M-Pesa, card, bank, online giving, recurring gifts, receipts, statements, bank deposits, annual statements.
- Accounting: full double-entry journal posting, fund accounting, budgets, procurement, petty cash, reconciliation, statements.
- Projects: budgets, pledges, contributions, expenses, milestones, contractors, progress dashboards.
- Communications: WhatsApp, SMS, email, push notifications, campaign tracking, delivery telemetry.
- Attendance: event attendance through QR, mobile check-in, and manual entry.
- Departments: objectives, budgets, calendars, activities, attendance, reports.
- Member Portal: giving history, statements, events, prayer requests, announcements, project progress, profile updates.

## Deployment

Traffic flows through NGINX ingress to the web and API services. The API uses PostgreSQL and managed provider APIs. For production, run PostgreSQL as AWS RDS or Azure Database for PostgreSQL, secrets through AWS Secrets Manager or Azure Key Vault, and object exports through S3 or Azure Blob Storage.
