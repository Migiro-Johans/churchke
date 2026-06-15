export const meta = {
  name: 'churchke-feature-modules',
  description: 'Full vertical slice: member portal, accounting+giving merge, projects PM, comms broadcast, group attendance, departments+budgets, events, admin/audit — schema, API, web, nav reorg',
  phases: [
    { title: 'Schema', detail: 'new models/enums + seed; prisma generate' },
    { title: 'Build', detail: '8 API modules + 7 web views in parallel (fixed contract)' },
    { title: 'Shell', detail: 'nav/IA reorg in page.tsx; merge giving under accounting' },
    { title: 'Verify', detail: 'register modules, build api, typecheck web, fix breakages' },
  ],
}

const ROOT = '/Users/yohans/ChurchKE'

const RULES = `Working in a git-tracked monorepo at ${ROOT} (NestJS+Prisma API in apps/api, Next.js 15 + React 19 + Ant Design + React Query web in apps/web).
HARD RULES:
- ONLY create/edit files inside the directories assigned to you. Other agents own other dirs in parallel; edits outside your set get clobbered.
- Do NOT run git, npm install, or prisma migrate. You MAY run read-only commands and (API agents) 'cd apps/api && npx tsc -p tsconfig.json --noEmit' to self-check.
- Match the existing code style EXACTLY. Study a sibling module/view first.
- Every API query/mutation MUST be tenant-scoped: derive tenantId from req.user.tenantId and include it in every Prisma where/data. Guard routes with @UseGuards(JwtAuthGuard, RolesGuard) + @Roles(...). Validate bodies with class-validator DTOs. Use the shared PrismaService from '../common/prisma.service'. Money fields are Prisma.Decimal — never float-math them.
- Return a concise bullet list of what you built + any TODOs.`

// ---- Shared API conventions, injected into every API agent ----
const API_CONV = `
API CONVENTIONS (follow the existing modules in apps/api/src/{membership,giving,accounting} verbatim):
- A module dir has: <name>.module.ts (exports <Name>Module, providers: [<Name>Service, PrismaService]), <name>.controller.ts, <name>.service.ts, dto.ts.
- Controller: @ApiTags('<Name>') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Controller('<base>'). Import JwtAuthGuard from '../auth/jwt.guard', Roles from '../auth/rbac', RolesGuard from '../auth/roles.guard'.
- The authed request shape is { user: { sub: string; tenantId: string; roles: string[] } }. sub = userId.
- Roles available: platform_admin, division_admin, union_admin, conference_admin, district_pastor, church_admin, treasurer, department_leader, member, auditor.
- For list endpoints clamp take: Math.min(Math.max(take ?? default, 1), 100).
- Write an AuditLog row (model AuditLog: tenantId, actorId, action, entity, entityId, metadata Json) for create/update/delete and sensitive actions, mirroring giving.service reconcile.
- Do NOT edit app.module.ts (the Verify phase registers your module) or apps/api/src/common/* or apps/api/src/integrations/* (import those services; if you need EmailService/SmsService/WhatsappService, import them from '../integrations/<x>.service' and add to your module providers OR note that IntegrationsModule must be imported — the Verify phase handles module wiring).`

const WEB_CONV = `
WEB CONVENTIONS:
- You own ONLY apps/web/src/features/<feature>/ . Create a self-contained, default-exported React client component named <View> in <View>.tsx plus any columns/forms/api files in that dir.
- 'use client' at top. Use Ant Design (antd) + @ant-design/icons + @tanstack/react-query (useQuery/useMutation/useQueryClient) + antd 'message' for toasts — exactly like apps/web/src/features/membership/MembershipView.tsx.
- DATA: create apps/web/src/features/<feature>/api.ts that imports the shared axios instance: import { api } from '@/lib/api'; and exports typed load/create/update/delete functions hitting the endpoints in your contract (paths are under baseURL which already includes /api). Define your own TS types for responses. Do NOT edit apps/web/src/lib/api.ts (shared).
- Read role via: import { useAppStore } from '@/lib/store'; const roles = useAppStore((s)=>s.currentUser?.roles ?? []); and import { hasAnyRole } from '@/lib/permissions'. Gate write actions by role per your contract. Do NOT edit store.ts or permissions.ts (the Shell phase does).
- The view is self-fetching and takes NO required props (the shell renders <FeatureView />). Handle loading/empty/error states gracefully (Skeleton/Empty). Reuse money/date formatting from '@/lib/format' (formatCurrency, formatDate).
- Currency is KES. Keep it clean, responsive (use Grid useBreakpoint for mobile), and visually consistent with the existing views (Cards, Tables, Tags, Statistic, Drawer/Modal forms).`

phase('Schema')
const schema = await agent(`${RULES}

YOU OWN ONLY: apps/api/prisma/schema.prisma and apps/api/prisma/seed.js.
Read both fully first. Then ADD the following to schema.prisma (additive only — do not remove/rename existing fields). Add proper back-relations on Tenant, Member, Department, Project where a new model relates to them (Prisma requires both sides).

NEW ENUMS:
  enum PastoralRequestType { VISITATION PASTORAL_VISIT PRAYER COUNSELING OTHER }
  enum RequestStatus { REQUESTED ACKNOWLEDGED SCHEDULED COMPLETED CANCELLED }
  enum TaskStatus { TODO IN_PROGRESS BLOCKED DONE }
  enum DeptRole { LEADER ASSISTANT MEMBER }

NEW MODELS (all tenant-scoped with a real relation to Tenant + back-relation on Tenant):
  PastoralRequest { id cuid; tenantId; memberId; type PastoralRequestType; status RequestStatus @default(REQUESTED); subject String?; details String?; preferredDate DateTime?; assignedToUserId String?; scheduledAt DateTime?; resolutionNote String?; createdAt @default(now()); updatedAt @updatedAt; relations: tenant, member (Member, back-relation pastoralRequests); @@index([tenantId, status]) }
  DepartmentMember { id cuid; departmentId; memberId; role DeptRole @default(MEMBER); joinedAt @default(now()); relations: department (back-relation members on Department), member (back-relation departmentMemberships on Member); @@unique([departmentId, memberId]) }
  DepartmentActivity { id cuid; tenantId; departmentId; title String; description String?; churchYear Int; activityDate DateTime?; status RequestStatus @default(REQUESTED); budgetedAmount Decimal @default(0); actualAmount Decimal @default(0); createdAt @default(now()); relations: tenant, department (back-relation activities on Department); @@index([tenantId, churchYear]) }
  ProjectTask { id cuid; tenantId; projectId; title String; description String?; status TaskStatus @default(TODO); assigneeMemberId String?; dueDate DateTime?; createdAt @default(now()); updatedAt @updatedAt; relations: project (back-relation tasks on Project), assignee Member? (back-relation assignedTasks on Member); @@index([projectId, status]) }

ALSO add OPTIONAL fields (no data migration risk):
  Department: leaderId String?  (no relation needed)
  Communication: targetDepartmentId String?  and  createdById String?

SEED (apps/api/prisma/seed.js): study the existing seed, then ADD representative demo rows for the SAME demo tenant/church/orgUnit so the new UI shows data: 3-4 Departments (with budget, objectives, a leaderId pointing at a seeded member) each with a few DepartmentMembers and 2-3 DepartmentActivities (churchYear 2026, mix of budgeted/actual); 2-3 Projects with Milestones, Pledges, and ProjectTasks (varied TaskStatus + assignee); 4-5 Events (mix past/upcoming startsAt, types like 'Sabbath Service','Youth Meeting','Choir Practice'); some AttendanceRecords against those events; 1-2 Communications with CommunicationDelivery rows; 2-3 PastoralRequests from seeded members (varied status). Ensure seeded Members have email + phone populated (needed for receipt sending). Use upsert/createMany guarded so re-running the seed is idempotent. Keep using the existing tenant/orgUnit/member/fund/account ids already created earlier in the file.

FINALLY run \`cd ${ROOT} && npx prisma generate\` so the generated client has the new models/enums for downstream agents (this needs no DB). Confirm it succeeds. Report the exact model/enum/field names you added so downstream agents use them correctly.`, { label: 'schema', phase: 'Schema' })

phase('Build')

// ---------- API module specs ----------
const apiAgents = [
  { label: 'api:portal', dir: 'apps/api/src/portal', mod: 'PortalModule', spec: `
MEMBER SELF-SERVICE PORTAL. Create apps/api/src/portal/ (PortalModule/Controller/Service/dto). Base @Controller('portal'). The member's user has user.memberId — your service must resolve memberId from req.user.sub (prisma.user.findUnique). If the user has no linked member, throw ForbiddenException for the "me" routes.
Endpoints:
- GET  /portal/me  → { member basic profile, linked orgUnit }  (any authenticated member)
- GET  /portal/me/contributions  → that member's own contributions (fund name, amount, channel, status, receiptNumber, contributionAt), newest first. ONLY their own.
- GET  /portal/me/pledges  → that member's pledges (project name, amount, fulfilled, dueDate).
- POST /portal/me/contributions/:id/receipt  → send the receipt for one of THEIR OWN receipted contributions via email (if member.email) and/or SMS (if member.phone) using EmailService/SmsService (import from '../integrations/email.service' / '../integrations/sms.service', add to providers). Build a simple receipt text/html (church name, receipt no, fund, amount, date). Verify the contribution belongs to this member+tenant. Return { emailed: bool, smsed: bool, receiptNumber }. Audit-log it.
- POST /portal/requests  → member creates a PastoralRequest { type, subject?, details?, preferredDate? } (memberId from user). status REQUESTED.
- GET  /portal/requests  → member's own PastoralRequests.
- GET  /portal/requests/manage  @Roles('church_admin','district_pastor','platform_admin') → all PastoralRequests for the tenant (include member name), newest first.
- PATCH /portal/requests/:id  @Roles('church_admin','district_pastor','platform_admin') → update { status?, assignedToUserId?, scheduledAt?, resolutionNote? }. Audit-log.
All "me" routes: just @UseGuards(JwtAuthGuard) (any authed user with a member). Management routes add RolesGuard + @Roles.` },

  { label: 'api:finance', dir: 'apps/api/src/{giving,accounting}', mod: 'GivingModule,AccountingModule', spec: `
EXTEND the existing giving + accounting modules (you own apps/api/src/giving/ AND apps/api/src/accounting/). Do NOT break existing endpoints/signatures.
GIVING additions:
- POST /giving/contributions/:id/receipt/send  @Roles('treasurer','church_admin') → send the receipt for a contribution to its member via EmailService/SmsService (import from '../integrations/...'; add providers). Only RECEIPTED contributions; 400 otherwise. Return delivery summary. Audit-log.
ACCOUNTING additions:
- GET /accounting/trial-balance  @Roles('treasurer','church_admin','auditor') → compute per-account totals: for the tenant, group JournalLine debit/credit by account (join account code/name/type), return [{ accountCode, accountName, type, debit, credit, balance }] using Prisma.Decimal sums, plus totals. Replace the hardcoded part of GET /accounting/statements by ALSO returning a real 'generatedAt'. Keep /accounting/statements working.
- GET /accounting/budget-vs-actual?churchYear=  @Roles('treasurer','church_admin','auditor') → aggregate DepartmentActivity budgetedAmount vs actualAmount per department for the given churchYear (default 2026), return [{ departmentId, departmentName, budgeted, actual, variance }]. (DepartmentActivity is a new model — fields: departmentId, churchYear, budgetedAmount, actualAmount; join Department.name.)
Keep all money as Prisma.Decimal; convert with .toString() only at the response boundary if needed.` },

  { label: 'api:projects', dir: 'apps/api/src/projects', mod: 'ProjectsModule', spec: `
PROJECT MANAGEMENT. Create apps/api/src/projects/. Base @Controller('projects'). Read for any authed user; writes @Roles('church_admin','treasurer','department_leader','platform_admin').
- GET    /projects  → list projects (name, category, budget, raised, spent, progressPct, status, startDate, endDate, orgUnit name) + counts of tasks/milestones.
- GET    /projects/:id  → one project with milestones, tasks (assignee member name), pledges.
- POST   /projects  → create { name, category, budget, orgUnitId, startDate?, endDate?, status? }. Validate orgUnitId belongs to tenant.
- PATCH  /projects/:id  → update any of { name, category, budget, raised, spent, progressPct (0-100), status, startDate, endDate }.
- DELETE /projects/:id  → delete (and its tasks/milestones/pledges) — guard tenant.
- GET    /projects/:id/tasks  → tasks for project (ProjectTask model).
- POST   /projects/:id/tasks  → create { title, description?, assigneeMemberId?, dueDate?, status? }.
- PATCH  /projects/tasks/:taskId  → update { title?, description?, status?, assigneeMemberId?, dueDate? }.
- DELETE /projects/tasks/:taskId.
- POST   /projects/:id/milestones  → { name, dueDate? }; PATCH /projects/milestones/:mid → { completed?, name?, dueDate? }.
Audit-log create/delete of projects. All tenant-scoped (validate project belongs to tenant on nested routes).` },

  { label: 'api:communications', dir: 'apps/api/src/communications', mod: 'CommunicationsModule', spec: `
COMMUNICATION / BROADCAST HUB. Create apps/api/src/communications/. Base @Controller('communications'). @Roles('church_admin','district_pastor','department_leader','platform_admin') for broadcast; read for those roles too.
- GET  /communications/segments → list selectable broadcast targets: { allMembers: count, byStatus: [{status, count}], departments: [{id, name, memberCount}] }. (Departments + DepartmentMember are models; member statuses from MemberStatus enum.)
- GET  /communications  → recent Communications with delivery counts (sent/total) and channel/subject/segment/createdAt.
- POST /communications/broadcast → body { channel: WHATSAPP|SMS|EMAIL|PUSH, subject?, body, segment } where segment is one of: 'ALL', 'STATUS:ACTIVE' (or any MemberStatus), 'DEPT:<departmentId>'. Service: resolve recipient members for the tenant (ALL = all members; STATUS = members with that status; DEPT = members via DepartmentMember of that dept), pick recipient address by channel (email→member.email, SMS/WHATSAPP→member.phone, PUSH→memberId), skip members without an address. Create one Communication (status SENT, sentAt now, store segment + targetDepartmentId if DEPT) + a CommunicationDelivery per recipient, and 'send' each via the matching stub service (EmailService/SmsService/WhatsappService imported from '../integrations/...'; add to providers). Return { communicationId, recipients, delivered, skipped }. Audit-log.
Set createdById = req.user.sub on the Communication.` },

  { label: 'api:attendance', dir: 'apps/api/src/attendance', mod: 'AttendanceModule', spec: `
ATTENDANCE (participation across services/groups). Create apps/api/src/attendance/. Base @Controller('attendance'). Writes @Roles('church_admin','district_pastor','department_leader','platform_admin'); reads same + 'treasurer','auditor'.
- GET  /attendance/events?from=&to= → events usable as attendance sessions (id, name, type, startsAt, department name) for the tenant, recent first.
- POST /attendance/check-in → { eventId, memberId, method? } record one AttendanceRecord (validate event+member belong to tenant; method default 'MANUAL'). Avoid duplicate (same event+member) — if exists, return it.
- POST /attendance/bulk → { eventId, memberIds: string[], method? } create many (skip dups). Return { recorded, skipped }.
- GET  /attendance/event/:eventId → records for an event with member names.
- GET  /attendance/report?eventId?&departmentId?&from?&to? → counts: total check-ins, unique members, and a breakdown by event type and by department (join Event.departmentId→Department.name).
- GET  /attendance/summary → tenant totals: total records, unique members, last 6 events with their attendance counts.
Audit-log bulk/check-in.` },

  { label: 'api:departments', dir: 'apps/api/src/departments', mod: 'DepartmentsModule', spec: `
DEPARTMENTS + BUDGETS + ACTIVITIES. Create apps/api/src/departments/. Base @Controller('departments'). Writes @Roles('church_admin','platform_admin') and a department_leader may manage their own dept members/activities; reads any authed.
- GET    /departments → list (id, name, objectives, budget, leaderId + leader member name if leaderId set, orgUnit name, memberCount, activityCount).
- POST   /departments → create { name, orgUnitId, objectives?: string[], budget?, leaderId? } (validate orgUnitId, leaderId member ∈ tenant).
- PATCH  /departments/:id → update { name?, objectives?, budget?, leaderId? }.
- DELETE /departments/:id → delete dept (and its DepartmentMember + DepartmentActivity rows) — tenant-guarded; block if it has Events? (just detach: set null is hard) — instead 400 if events reference it.
- GET    /departments/:id/members → DepartmentMember rows with member name/number/role.
- POST   /departments/:id/members → { memberId, role? } add (DepartmentMember; unique dept+member).
- DELETE /departments/:id/members/:memberId → remove.
- GET    /departments/:id/activities?churchYear= → DepartmentActivity rows.
- POST   /departments/:id/activities → { title, churchYear, description?, activityDate?, budgetedAmount?, status? }.
- PATCH  /departments/activities/:activityId → { title?, status?, actualAmount?, activityDate?, budgetedAmount? }.
- GET    /departments/:id/budget-summary?churchYear= → { budget (dept.budget), totalBudgeted, totalActual, variance, byActivity: [...] } using Decimal sums over activities.
Audit-log dept create/delete and member add/remove.` },

  { label: 'api:events', dir: 'apps/api/src/events', mod: 'EventsModule', spec: `
EVENTS (visible to all members). Create apps/api/src/events/. Base @Controller('events'). Writes @Roles('church_admin','district_pastor','department_leader','platform_admin'); reads = ANY authenticated user (members must see events) → for GET routes use only @UseGuards(JwtAuthGuard) (no RolesGuard) OR RolesGuard with no @Roles (which allows all).
- GET    /events?scope=upcoming|past|all → list events (id, name, type, startsAt, endsAt, capacity, ticketed, orgUnit name, department name, attendanceCount). Default scope=all, upcoming sorted asc, past desc.
- GET    /events/:id → one event.
- POST   /events → { name, type, startsAt, endsAt?, orgUnitId, departmentId?, capacity?, ticketed? } (validate orgUnitId/departmentId ∈ tenant).
- PATCH  /events/:id → update those fields.
- DELETE /events/:id → delete (block/clean attendance: 400 if it has AttendanceRecords, or delete them — choose delete-records-then-event in a transaction).
Audit-log create/delete.` },

  { label: 'api:admin', dir: 'apps/api/src/admin', mod: 'AdminModule', spec: `
ADMIN — SECURITY & AUDIT. Create apps/api/src/admin/. Base @Controller('admin'). @Roles('church_admin','platform_admin','auditor') for reads; user/role mutations @Roles('church_admin','platform_admin').
- GET /admin/audit-logs?take=&action=&entity= → AuditLog rows (newest first, tenant-scoped, optional filters), include actor email if resolvable.
- GET /admin/users → tenant users with roles (key+name), mfaEnabled, lastLoginAt, linked member name.
- GET /admin/roles → tenant roles (key, name, description, userCount).
- GET /admin/security-overview → { totalUsers, mfaEnabledCount, mfaAdoptionPct, usersNeverLoggedIn, loginsLast30d (count users with lastLoginAt within 30d — compute from a passed-in 'now' is not available; use new Date() server-side is fine here), recentAuditCount }.
Read-only is fine for this pass (no user mutation needed). Tenant-scope everything.` },
]

// ---------- web view specs ----------
const webAgents = [
  { label: 'web:portal', dir: 'apps/web/src/features/portal', view: 'PortalView', spec: `
MEMBER SELF-SERVICE PORTAL view (features/portal/PortalView.tsx). For the logged-in member. Sections:
- "My Giving": table of GET /portal/me/contributions (fund, amount KES, channel, status Tag, receipt no, date). For RECEIPTED rows show a "Email/SMS my receipt" button → POST /portal/me/contributions/:id/receipt (toast the result).
- "My Pledges": GET /portal/me/pledges as a small list/progress.
- "Request a Visit / See a Pastor": a Card with a Button opening a Modal/Drawer form → POST /portal/requests { type (Select: VISITATION/PASTORAL_VISIT/PRAYER/COUNSELING/OTHER), subject, details, preferredDate (DatePicker) }. On success toast + refetch.
- "My Requests": table of GET /portal/requests (type, status Tag, preferredDate, scheduledAt).
Use react-query; this view is for everyone (members). Keep it warm/welcoming. api.ts wraps all 4 GETs + 2 POSTs.` },

  { label: 'web:projects', dir: 'apps/web/src/features/projects', view: 'ProjectsView', spec: `
PROJECTS PM view (features/projects/ProjectsView.tsx) — a customizable project management tool.
- Top: list/cards of GET /projects with budget/raised/spent, a Progress bar (progressPct), status Tag, category.
- "New Project" button (gate to roles church_admin/treasurer/department_leader) → Drawer form POST /projects.
- Select a project → detail panel: editable status/progress (PATCH /projects/:id), a TASK BOARD grouped by TaskStatus (TODO/IN_PROGRESS/BLOCKED/DONE) from GET /projects/:id/tasks; add task (POST), change task status via a Select or move (PATCH /projects/tasks/:id), delete task; show milestones with a checkbox to complete (PATCH /projects/milestones/:mid).
- Keep it usable on mobile (stack columns). api.ts wraps project + task + milestone calls.` },

  { label: 'web:communications', dir: 'apps/web/src/features/communications', view: 'CommunicationsView', spec: `
COMMUNICATION HUB view (features/communications/CommunicationsView.tsx) — broadcasting to groups.
- "Compose Broadcast" Card/Drawer (gate church_admin/district_pastor/department_leader): Select channel (EMAIL/SMS/WHATSAPP/PUSH), Select target segment populated from GET /communications/segments (options: "All members (N)", each "Status: ACTIVE (N)", each department "Dept: Youth (N)"), subject (when EMAIL), body textarea, Send → POST /communications/broadcast. Map the chosen option to segment string 'ALL' | 'STATUS:ACTIVE' | 'DEPT:<id>'. Toast { delivered, skipped }.
- "Recent Broadcasts": table from GET /communications (channel Tag, subject/segment, sent/total, createdAt).
api.ts wraps segments + list + broadcast.` },

  { label: 'web:attendance', dir: 'apps/web/src/features/attendance', view: 'AttendanceView', spec: `
ATTENDANCE view (features/attendance/AttendanceView.tsx) — participation across services/groups.
- "Summary" stats from GET /attendance/summary (total check-ins, unique members) + last events with counts.
- "Record Attendance": Select an event (GET /attendance/events), then either check in a member (Select member — but we have no member list endpoint here; use a free text? Better: provide a multi-select of members loaded via GET to /membership/members through the shared api — call api.get('/membership/members')). Provide a multi-select of members + "Record" → POST /attendance/bulk { eventId, memberIds }. Toast {recorded, skipped}.
- "Reports": GET /attendance/report with breakdown by event type and by department, shown as a small table/Statistic grid.
Gate the record action to church_admin/district_pastor/department_leader. api.ts wraps events/summary/report/bulk (+ reuse shared api for members list).` },

  { label: 'web:departments', dir: 'apps/web/src/features/departments', view: 'DepartmentsView', spec: `
DEPARTMENTS view (features/departments/DepartmentsView.tsx) — create/remove departments, budgets, members, activities for a church year.
- List departments (GET /departments): name, leader, budget KES, memberCount, activityCount; "New Department" (gate church_admin) → Drawer POST /departments { name, orgUnitId (load via api.get('/membership/org-units')), objectives (tags input), budget, leaderId? }. Delete department button (confirm Popconfirm) DELETE /departments/:id.
- Select a department → tabs: MEMBERS (GET /departments/:id/members; add member multi-select via api.get('/membership/members') → POST; remove → DELETE), ACTIVITIES (a churchYear InputNumber default 2026; GET activities; add activity POST { title, churchYear, activityDate, budgetedAmount }; edit actualAmount/status PATCH), BUDGET (GET /departments/:id/budget-summary?churchYear= → budget vs totalBudgeted vs totalActual vs variance as Statistics + per-activity table).
Gate writes to church_admin (+ department_leader). api.ts wraps all department/member/activity/budget calls.` },

  { label: 'web:events', dir: 'apps/web/src/features/events', view: 'EventsView', spec: `
EVENTS view (features/events/EventsView.tsx) — add/remove events, visible to every member.
- A Segmented "Upcoming | Past | All" → GET /events?scope=. Show as cards or a table: name, type Tag, date/time (formatDate), department, capacity, attendanceCount.
- "Add Event" button (gate church_admin/district_pastor/department_leader) → Drawer form POST /events { name, type, startsAt (DatePicker showTime), endsAt?, orgUnitId (api.get('/membership/org-units')), departmentId? (api.get('/departments')), capacity?, ticketed? }.
- Delete event (Popconfirm, gated) → DELETE /events/:id.
Everyone (members) can VIEW. api.ts wraps list/create/delete (+ reuse shared api for org-units & departments).` },

  { label: 'web:admin', dir: 'apps/web/src/features/admin', view: 'AdminView', spec: `
ADMIN view (features/admin/AdminView.tsx) — Security & Audit (moved here from the old 'security' section). Gate the WHOLE view to roles church_admin/platform_admin/auditor (if user lacks them, render an Empty "Restricted" state).
- "Security Overview": Statistic grid from GET /admin/security-overview (total users, MFA adoption %, never-logged-in, logins last 30d).
- "Users": table GET /admin/users (name, email, roles Tags, MFA on/off Tag, lastLoginAt, linked member).
- "Roles": table GET /admin/roles (key, name, description, userCount).
- "Audit Trail": table GET /admin/audit-logs?take=50 (createdAt, actor, action, entity, entityId) with optional action/entity filter inputs.
api.ts wraps the 4 GETs.` },
]

const buildTasks = [
  ...apiAgents.map((a) => ({
    label: a.label, phase: 'Build',
    prompt: `${RULES}\n${API_CONV}\n\nYOU OWN ONLY: ${a.dir}. You may run \`cd ${ROOT}/apps/api && npx tsc -p tsconfig.json --noEmit\` to self-check (new Prisma models are already generated).\n\n${a.spec}`,
  })),
  ...webAgents.map((a) => ({
    label: a.label, phase: 'Build',
    prompt: `${RULES}\n${WEB_CONV}\n\nYOU OWN ONLY: ${a.dir}. Build the self-contained ${a.view} (default export) + its api.ts + any sub-components, all inside that dir.\n\n${a.spec}`,
  })),
]

const buildResults = await parallel(buildTasks.map((t) => () => agent(t.prompt, { label: t.label, phase: 'Build' })))

phase('Shell')
const shell = await agent(`${RULES}

YOU OWN ONLY: apps/web/src/app/page.tsx, apps/web/src/lib/store.ts, apps/web/src/lib/permissions.ts, and you MAY delete apps/web/src/features/operations/OperationsView.tsx (now unused). Do NOT touch any other features/* dir (they were just built by other agents and export a default self-contained <View/> from features/<f>/<View>.tsx).

Reorganize the information architecture per the product owner:
1. store.ts ActiveSection: set to exactly: 'dashboard' | 'portal' | 'membership' | 'accounting' | 'projects' | 'communications' | 'attendance' | 'departments' | 'events' | 'admin'. (Remove 'treasury' and 'security'.)
2. permissions.ts: add role groups used for gating menu items: MANAGE_PROJECTS:['church_admin','treasurer','department_leader','platform_admin'], MANAGE_COMMUNICATIONS:['church_admin','district_pastor','department_leader','platform_admin'], MANAGE_DEPARTMENTS:['church_admin','platform_admin'], MANAGE_EVENTS:['church_admin','district_pastor','department_leader','platform_admin'], VIEW_ADMIN:['church_admin','platform_admin','auditor']. Keep existing entries.
3. page.tsx nav (menuItems + mobile-nav): the sidebar order becomes — Executive Dashboard (dashboard), My Portal (portal, icon UserOutlined), Membership (membership), Accounting & Giving (accounting, icon BankOutlined), Projects (projects), Communication Hub (communications), Attendance (attendance), Departments (departments), Events (events), Admin (admin, icon SafetyCertificateOutlined). REMOVE the standalone 'Treasury & Giving' item. Gate the 'admin' menu item so it only appears for VIEW_ADMIN roles. Keep the menu usable for members (portal/events/attendance visible to all).
4. Content routing: keep the existing DashboardView, MembershipView, and AccountingView wiring. For the NEW sections render the new self-contained views (no props): import and render <PortalView/> (from '@/features/portal/PortalView'), <ProjectsView/>, <CommunicationsView/>, <AttendanceView/>, <DepartmentsView/>, <EventsView/>, <AdminView/> by section. Replace ALL usage of OperationsView.
5. MERGE Treasury & Giving INTO the 'accounting' section: when activeSection==='accounting', render a Segmented/Tabs control with two tabs — "Giving" (the existing contributions table + the existing ContributionDrawer/ReconcileContributionModal record/reconcile flow that currently lived under treasury) and "Ledger" (the existing AccountingView accounts/journals + JournalEntryDrawer). Preserve all existing handlers/mutations (recordContribution, reconcile, postJournalEntry) — just relocate their UI under the accounting section's Giving/Ledger tabs. Remove the now-dead fallbackContributionRows/funds/fallbackDashboard constants only if they become unused (keep whatever DashboardView still needs).
6. Keep auth/login, theming, the demo-data button, and React Query wiring intact. Ensure the file still type-checks (run \`cd ${ROOT}/apps/web && npx tsc --noEmit\`).
Report the final menu structure and how accounting/giving is presented.`, { label: 'shell', phase: 'Shell' })

phase('Verify')
const verify = await agent(`${RULES.replace('ONLY create/edit files inside the directories assigned to you', 'You are the INTEGRATION/VERIFY agent and MAY edit any file to wire things together and fix breakages')}

A schema change + 8 new/extended API modules + 7 new web views + a shell/nav reorg just landed in parallel. Integrate and make everything compile.

API WIRING (apps/api/src/app.module.ts):
1. Register the new modules in AppModule imports: PortalModule (./portal/portal.module), ProjectsModule (./projects/projects.module), CommunicationsModule (./communications/communications.module), AttendanceModule (./attendance/attendance.module), DepartmentsModule (./departments/departments.module), EventsModule (./events/events.module), AdminModule (./admin/admin.module). Keep all existing imports/providers (Throttler, APP_GUARD, the exception filter/interceptor, PrismaService).
2. Ensure modules that send messages can inject the integration services: confirm apps/api/src/integrations/integrations.module.ts EXPORTS EmailService, SmsService, WhatsappService and MpesaService; if a new module imports those services, either it lists them in its own providers OR imports IntegrationsModule. Make whichever the module authors chose actually work (prefer: each such module provides the services it injects, to avoid cross-module coupling — add them to that module's providers if missing). Fix any DI errors.

BUILD/TYPECHECK (fix ALL errors, keep each author's intent):
3. cd ${ROOT} && npx prisma generate  (must pass).
4. cd ${ROOT}/apps/api && npx tsc -p tsconfig.json --noEmit  then  npm run build  (nest build). Fix type/DI errors.
5. cd ${ROOT}/apps/web && npx tsc --noEmit . Fix breakages — especially shell imports of the new views (ensure each features/<f>/<View>.tsx default-exports the component the shell imports; if an author used a named export, reconcile by adjusting the SHELL import, not the feature file, unless the feature file is clearly wrong).
6. Re-run until API build + web typecheck both pass. Do NOT run prisma migrate or git.
Return: pass/fail of each check, the list of registered modules, key fixes made, and any remaining TODOs (note that the DB migration still needs to be applied by the operator).`, { label: 'verify', phase: 'Verify' })

return {
  schema,
  build: buildTasks.map((t, i) => ({ area: t.label, summary: buildResults[i] })),
  shell,
  verify,
}
