# Handoff — Capability-Driven RBAC ("interfaces from the organogram")

Branch: `feat/capability-driven-rbac` (not committed yet)
Goal: an admin feeds in the church organogram + roles, and the system composes a
tailored interface per role. Approach chosen: **capability-driven composition** —
roles are named bundles of capabilities; the UI renders nav/screens/actions from
the signed-in user's effective capabilities, scoped to their org unit.

---

## ✅ Done (Phases 0–2) — the keystone, verified working

The whole app now gates on **capabilities**, not hardcoded role keys.

- **Capability catalog (single source of truth)**
  - `apps/api/src/auth/capabilities.ts` — canonical list + `admin:all` wildcard +
    `expandCapabilities()` / `resolveCapabilities()`.
  - `apps/web/src/lib/capabilities.ts` — frontend mirror (keep in sync when adding caps).
  - `apps/api/prisma/denominations.js` — `ROLE_PERMISSIONS` bundles normalized to
    reproduce prior access. Two intentional changes: auditor is read-only on
    accounting (`accounting:read`); department leaders see Departments/Groups.
- **Backend resolves & exposes capabilities**
  - `auth.service.ts` — `/auth/me` response and the JWT now include a
    `capabilities: string[]` union across the user's roles.
  - `auth/rbac.ts` + `auth/permission.guard.ts` — new `@RequirePermission('…')`
    decorator + `PermissionGuard`, registered in `auth.module.ts`. Available but
    **not yet applied to controllers** (see pending).
- **Frontend gates on capabilities**
  - `lib/permissions.ts` rewritten → `can()` / `canAny()` / `isStaff()`.
  - Hardcoded role-key arrays removed from `app/page.tsx` and 7 feature views:
    attendance, departments, events, projects, admin, communications, groups.
  - `AuthUser` type gained `capabilities` in both `lib/store.ts` and `lib/api.ts`.

**Verification done:** API builds, web `tsc --noEmit` clean, API tests 5/5, web
tests 4/4, DB re-seeded, live `/auth/me` confirms treasurer→{giving,accounting,
reports,projects,portal} and member→{portal:read}.

---

## ⏳ Pending

### 1. Backend authorization still gates on role keys (security gap)
Controllers use `@Roles('church_admin')` + `RolesGuard`. The frontend now hides
UI by capability, but the **API still authorizes by role key**. Until controllers
migrate to `@RequirePermission(...)` + `PermissionGuard`, a custom tenant role
with the right capabilities would be hidden-correctly in the UI but could be
**rejected (or wrongly allowed) by the API**. Migrate controllers incrementally:
giving, accounting, membership, projects, communications, departments, groups,
events, admin, attendance, portal. The guard + decorator already exist.

### 2. Phase 3 — Admin authoring UI ("feed in the organogram")
Data model already supports all of this (`OrgUnit` tree, `OrgLevelDefinition`,
`Role.permissions`, `UserRole.orgUnitId`). Missing = the UI + endpoints:
- **Organogram builder** — CRUD + re-parent over `OrgUnit`, using
  `OrgLevelDefinition` for level labels. New `org` API module.
- **Role editor** — list/create/edit per-tenant `Role`; capabilities as a grouped
  checkbox matrix; "what this role sees" preview.
- **Assignment UI** — assign users → role → org unit (`UserRole` supports scope).

### 3. Org-scope enforcement (deferred from the plan)
Capabilities are currently **tenant-global**. `UserRole.orgUnitId` is stored but
not enforced — e.g. "department leader of Unit X" can act on Unit Y. Real
enforcement means threading org scope into queries/guards. Larger hardening pass;
do after Phase 3 authoring exists.

### 4. Phase 4 — Per-role landing dashboard (optional polish)
Compose the home dashboard from widgets the role's capabilities allow
(treasurer→treasury, pastor→pastoral requests, etc.).

### 5. Tests for the new layer
No unit tests yet for `expandCapabilities`/`resolveCapabilities`, `can/canAny/
isStaff`, or `PermissionGuard`. Add them.

### 6. Keep the two catalogs in sync
`apps/api/src/auth/capabilities.ts` and `apps/web/src/lib/capabilities.ts` are
hand-mirrored. Consider extracting to a shared `packages/` module later.

---

## Unrelated uncommitted work also in the tree
This branch was cut with other in-progress, uncommitted features present (not part
of this RBAC work): denomination-agnostic org migration, Groups, Recurring Giving
+ `integrations/payment.service.ts`, `AppSidebar`, `LoginScreen`, giving receipts.
Decide separately how/when to commit those.

---

## How to run / verify
```bash
# Postgres on :5445 must be up. API on :4000, web on :3000.
cd apps/api && npm run prisma:seed   # refresh Role.permissions bundles
cd apps/api && npm run start:dev     # nest watch, port 4000
cd apps/web && npm run dev           # next, port 3000

# Confirm capabilities resolve (demo password: ChurchKE123!):
# POST /api/auth/login -> accessToken; GET /api/auth/me -> { roles, capabilities }
```
Demo users: `treasurer@churchke.test`, `admin@churchke.test` (church_admin),
`member@churchke.test`.

## Suggested next step
Migrate controllers to `@RequirePermission` (#1) — it closes the security gap and
makes the backend match the frontend — then build Phase 3 authoring (#2).
