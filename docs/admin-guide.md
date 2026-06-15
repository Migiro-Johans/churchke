# Administrator Documentation

## Setup

1. Create the tenant.
2. Configure org units from Division down to Church.
3. Create funds and chart of accounts.
4. Configure roles and organization scopes.
5. Add payment, SMS, WhatsApp, and email provider credentials.
6. Invite pastors, treasurers, department leaders, auditors, and members.

## Backups

Use managed PostgreSQL point-in-time recovery. Export encrypted logical backups daily and test restore procedures monthly.

## Reporting

Administrators can export membership, contribution, attendance, project, department, and financial reports to PDF, Excel, and CSV. Sensitive exports should be logged and reviewed.

## Operations

Use Kubernetes deployments with health checks, rolling updates, horizontal scaling, and managed secrets. Monitor API latency, failed jobs, provider callback failures, payment reconciliation mismatches, and audit-log volume.
