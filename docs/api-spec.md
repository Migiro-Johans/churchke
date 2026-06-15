# API Specification

The NestJS API exposes Swagger at `/api/docs`.

## Authentication

- `POST /api/auth/demo-login`: development token issue endpoint.
- `POST /api/auth/login`: email/password login with JWT response.
- `GET /api/auth/me`: authenticated user profile, tenant, roles, and linked member.
- Planned production endpoints:
  - `POST /api/auth/mfa/verify`
  - `GET /api/auth/google`
  - `GET /api/auth/microsoft`
  - `POST /api/auth/refresh`
  - `POST /api/auth/logout`

JWT payload includes `sub`, `email`, `tenantId`, and `roles`.

## ERP

- `GET /api/erp/modules`: enabled module catalog.
- `GET /api/erp/dashboard`: authenticated tenant executive metrics, fund allocation, and recent contributions.

## Giving

- `GET /api/giving/funds`: contribution fund lookup for the authenticated tenant.
- `GET /api/giving/contributions`: recent contributions for the authenticated tenant.
- `POST /api/giving/contributions`: records a pending contribution by `fundId` or `fundCode`, optional member, amount, channel, and external reference.
- `POST /api/giving/contributions/:id/reconcile`: marks a contribution receipted, creates a balanced journal entry, and writes an audit event.

## Membership

- `GET /api/membership/org-units`: tenant organization units for member placement.
- `GET /api/membership/members?search=...`: searchable tenant member registry.
- `POST /api/membership/members`: creates a member in a tenant org unit.

## Accounting

- `GET /api/accounting/accounts`: active chart-of-account lookup for the authenticated tenant.
- `GET /api/accounting/journal-entries`: recent journal entries with account lines for the authenticated tenant.
- `POST /api/accounting/journal-entries`: posts balanced debit/credit lines.
- `GET /api/accounting/statements`: lists available financial statements and exports.

## Integration Contracts

- M-Pesa STK push: phone, amount, account reference, callback URL.
- M-Pesa reconciliation: receipt number, amount, phone.
- WhatsApp template: recipient, template key, variables.
- SMS: recipient and body.
- Email: recipient, subject, HTML body.

All provider callbacks should be persisted with raw payload, verification result, matched contribution, and audit event.
