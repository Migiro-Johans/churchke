# Security Model

## Controls

- RBAC with tenant and organization-unit scoping.
- MFA flag and MFA verification flow for privileged users.
- JWT access tokens with short expiration and refresh-token rotation.
- API rate limiting through Nest throttling.
- Helmet security headers.
- Audit logs for financial postings, approvals, member profile changes, role changes, login events, exports, and provider callbacks.
- Encryption in transit through TLS at ingress.
- Encryption at rest through managed database and object storage encryption.

## Financial Safeguards

- Double-entry validation before journal posting.
- Receipt number uniqueness by tenant.
- M-Pesa reconciliation status tracking.
- Segregation of duties for collection, approval, posting, and reconciliation.
- Immutable posted journal entries; corrections should be reversal entries.
- Export logs for contribution statements and financial reports.

## Compliance

The platform is designed for OWASP ASVS-aligned controls and GDPR/data-protection practices:

- Data minimization for member profiles.
- Consent-aware communication preferences.
- Right-to-access exports.
- Retention policies for inactive members and audit data.
- Breach response runbooks and backup recovery drills.
