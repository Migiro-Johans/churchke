# Forms + Workflow / Automation Engine — Design

> The first-time-visitor → member **assimilation engine**: a form builder, an event-driven
> **Automation** layer, and multi-step **Workflow** pipelines that people progress through.
> This is Tier-1 #1 in [`roadmap.md`](./roadmap.md).

## 1. Reference architectures (researched, cited)

Two mature models, verified against first-party vendor docs:

### Planning Center — config-first (our primary model)
- **Forms** have three field types: **Profile** (writes to the member record), **Basic**, and
  a dedicated **Workflow field** that "adds someone to a workflow based on their response"
  (the workflow must have ≥1 step). Forms also support **conditional fields** that display
  only when a connected field is answered or gets a specific value.
  *[help.planningcenter.com/en/139191-forms-overview.html]*
- On submission, **Automations** fire with two trigger modes — **All submissions** vs
  **Submissions with a response** (only when a particular option is selected). Conditionable
  fields are limited to closed-choice fields (dropdown/checkbox/yes-no/campus).
  Actions: **send templated email, add to workflow, update profile fields, add to group,
  create task**, add to team/event, send mobile pass.
  *[planningcenter.com/changelog/people/trigger-automations-based-on-form-responses (June 2026);
  help.planningcenter.com/en/144357-automations-in-people.html;
  planningcenter.com/blog/2018/12/form-automations]*
- Two complementary routing mechanisms: **blanket** (every submitter → one workflow) and
  **per-answer** (Workflow field routes by response, e.g. "prayer request" → prayer-team
  workflow).
- Services adds **team-membership triggers** (person added/removed from a team → add to
  group, create/assign task with due-date offset). *[help.planningcenter.com/en/144359]*

### Rock RMS — power model (borrow the routing idea)
- Workflows = **Activities → ordered Actions** ("Actions are the smallest unit of work"),
  actions grouped into 15 categories (Communications, Connections, People, Groups, Finance,
  Workflow Control, …). *[community.rockrms.com/WorkflowActions]*
- First-time-guest pipeline triggers off a Boolean `Is First Time?` person attribute and
  files follow-up via **Connection Opportunities / Connection Requests** — i.e. a "card"
  representing a person who needs follow-up, routed to a queue.
  *[community.rockrms.com/recipes/75/a-first-time-guest-workflow]*

### Breeze — hybrid-lite (sanity floor)
- Mostly form → admin entry → staff-owned **Follow Ups**, but it *does* automate: daily
  new-attender task (9am), hourly form auto-tagging, follow-up progression chaining. The
  "Breeze has no automation" claim was **refuted 0-3** in research. *[support.breezechms.com/.../Follow-Ups]*

### Decision for ChurchKE
Adopt **PCO's two-concept split** — **Automations** (event → condition → fire-and-forget
actions) feeding **Workflows** (a person-**Card** progressing through ordered steps with
assignees + due dates) — because it is the easiest to author. Borrow Rock's insight that a
workflow Card is a routed follow-up ("Connection Request") that lands in a queue. Skip Rock's
Lava/scripting complexity for v1; configuration over code.

---

## 2. What we can reuse (don't rebuild)

| Engine capability | Existing ChurchKE primitive |
|---|---|
| send email / SMS / WhatsApp | `Communication` + `CommunicationDelivery` + `integrations/*` stubs |
| update member profile / lifecycle status | `Member.status` + `MemberStatusDefinition` (per-tenant) |
| add to group / department | `GroupMember` / `DepartmentMember` |
| create pastoral follow-up | `PastoralRequest` |
| capability gating + tenant isolation | RBAC layer (`PermissionGuard`, `tenantId` everywhere) |
| audit | `AuditLog` |

**Genuinely new:** Form tables, Automation tables, Workflow tables, a **generic Task**
(today's `ProjectTask` is project-scoped and can't be reused), and the **scheduler**
(Tier-0 dependency).

---

## 3. Data model (Prisma)

```prisma
// ---------- FORMS ----------
model Form {
  id          String   @id @default(cuid())
  tenantId    String
  orgUnitId   String?
  name        String
  slug        String                 // public URL: /f/:slug
  description String?
  isPublic    Boolean  @default(true) // submit without auth (connection card)
  active      Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  fields      FormField[]
  submissions FormSubmission[]
  automations Automation[]
  tenant      Tenant   @relation(fields: [tenantId], references: [id])

  @@unique([tenantId, slug])
}

model FormField {
  id              String  @id @default(cuid())
  formId          String
  order           Int
  key             String                 // stable key used in answers JSON
  label           String
  type            FormFieldType
  required        Boolean @default(false)
  options         String[]               // for DROPDOWN / CHECKBOX
  profileMapping  String?                // e.g. "fullName","phone","email" → writes to Member
  conditionalOnFieldId String?           // show only when…
  conditionalValue     String?           // …this field equals this value

  form Form @relation(fields: [formId], references: [id])
  @@unique([formId, key])
}

enum FormFieldType {
  TEXT
  EMAIL
  PHONE
  DROPDOWN
  CHECKBOX
  YESNO
  DATE
  PROFILE          // maps to a Member field via profileMapping
  WORKFLOW         // PCO "Workflow field": routes submitter into a workflow by answer
}

model FormSubmission {
  id          String   @id @default(cuid())
  tenantId    String
  formId      String
  memberId    String?                    // created/linked on submit
  answers     Json                       // { fieldKey: value }
  consent     Boolean  @default(false)   // DPA lawful-basis flag…
  consentAt   DateTime?                  // …and timestamp
  ipAddress   String?
  createdAt   DateTime @default(now())

  form   Form    @relation(fields: [formId], references: [id])
  tenant Tenant  @relation(fields: [tenantId], references: [id])
  @@index([tenantId, createdAt])
}

// ---------- AUTOMATIONS (event → condition → actions) ----------
model Automation {
  id            String   @id @default(cuid())
  tenantId      String
  name          String
  triggerType   AutomationTrigger
  formId        String?                  // when triggerType = FORM_SUBMITTED
  // condition: fire on all, or only when responseField == responseValue
  responseField String?
  responseValue String?
  active        Boolean  @default(true)
  createdAt     DateTime @default(now())

  form    Form?              @relation(fields: [formId], references: [id])
  actions AutomationAction[]
  tenant  Tenant             @relation(fields: [tenantId], references: [id])
  @@index([tenantId, triggerType])
}

enum AutomationTrigger {
  FORM_SUBMITTED
  MEMBER_STATUS_CHANGED
  TEAM_ADDED
  GIVING_RECEIVED
  SCHEDULED            // time-based, fired by the scheduler
}

model AutomationAction {
  id           String  @id @default(cuid())
  automationId String
  order        Int
  type         ActionType
  config       Json                       // shape depends on type (see §4)

  automation Automation @relation(fields: [automationId], references: [id])
}

enum ActionType {
  SEND_EMAIL
  SEND_SMS
  ADD_TO_WORKFLOW
  UPDATE_PROFILE
  ADD_TO_GROUP
  CREATE_TASK
  CREATE_PASTORAL_REQUEST
}

// ---------- WORKFLOWS (multi-step pipeline; a person = a Card) ----------
model Workflow {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  description String?
  active      Boolean  @default(true)
  createdAt   DateTime @default(now())

  steps WorkflowStep[]
  cards WorkflowCard[]
  tenant Tenant @relation(fields: [tenantId], references: [id])
}

model WorkflowStep {
  id              String  @id @default(cuid())
  workflowId      String
  order           Int
  name            String
  assigneeRoleKey String?               // who owns the human task (stable role key)
  dueOffsetDays   Int?                  // task due = card entered/advanced + N days
  autoAction      Json?                 // optional automated action on entering this step

  workflow Workflow      @relation(fields: [workflowId], references: [id])
  cards    WorkflowCard[]
}

model WorkflowCard {
  id            String   @id @default(cuid())
  tenantId      String
  workflowId    String
  memberId      String
  currentStepId String?
  status        CardStatus @default(ACTIVE)
  enteredAt     DateTime  @default(now())
  dueAt         DateTime?                // current step's due date (scheduler reads this)
  completedAt   DateTime?

  workflow    Workflow      @relation(fields: [workflowId], references: [id])
  currentStep WorkflowStep? @relation(fields: [currentStepId], references: [id])
  tenant      Tenant        @relation(fields: [tenantId], references: [id])
  @@index([tenantId, status])
  @@index([status, dueAt])               // scheduler hot path
}

enum CardStatus { ACTIVE COMPLETED REMOVED }

// ---------- GENERIC TASK (reusable across the app) ----------
model Task {
  id             String   @id @default(cuid())
  tenantId       String
  title          String
  description    String?
  assigneeUserId String?
  dueDate        DateTime?
  status         TaskStatus @default(TODO)   // reuse existing enum
  relatedType    String?                     // "WorkflowCard" | "PastoralRequest" | …
  relatedId      String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  tenant Tenant @relation(fields: [tenantId], references: [id])
  @@index([tenantId, status])
}
```

> `Tenant` gets back-relations for each new model. `WorkflowCard` is the "Connection Request"
> equivalent. `Task` is deliberately generic so check-in, pastoral care, and serving can
> reuse it later.

---

## 4. Action config shapes (`AutomationAction.config` / `WorkflowStep.autoAction`)

```jsonc
SEND_EMAIL              { "templateId": "...", "subject": "...", "body": "..." }
SEND_SMS                { "body": "Welcome to {{church}}, {{firstName}}!" }   // local gateway
ADD_TO_WORKFLOW         { "workflowId": "..." }
UPDATE_PROFILE          { "status": "VISITOR" }            // or any Member field
ADD_TO_GROUP            { "groupId": "..." }
CREATE_TASK             { "title": "Call visitor", "assigneeRoleKey": "district_pastor",
                          "dueOffsetDays": 3 }
CREATE_PASTORAL_REQUEST { "type": "PRAYER", "subject": "...", "assigneeRoleKey": "..." }
```

Template tokens (`{{firstName}}`, `{{church}}`, …) resolved from the `Member` + `Tenant`.

---

## 5. Canonical flow — first-time-visitor assimilation

```
Public connection-card Form  (isPublic, consent checkbox)
        │ submit
        ▼
FormSubmission  ──► create/link Member (status = VISITOR), write PROFILE fields
        │
        ▼  Automation { trigger: FORM_SUBMITTED, form: connectionCard }
        ├─ SEND_SMS         "Thanks for visiting, see you Sunday!"   (immediate)
        └─ ADD_TO_WORKFLOW  "New Believer Assimilation"
                 │
                 ▼  WorkflowCard created on step 1, dueAt = now + step.dueOffsetDays
   Step 1 "Welcome call"  (assignee: district_pastor, due +3d)  → CREATE_TASK
   Step 2 "Invite to newcomers' lunch" (due +7d, autoAction: SEND_SMS)
   Step 3 "Connect to a group"  (assignee: department_leader, due +14d)
                 │
                 ▼  Member status → ACTIVE  ⇒  Card COMPLETED
```

Per-answer routing: a `WORKFLOW`-type form field ("I'd like prayer") routes that submitter
into a *prayer-team* workflow in addition to the blanket assimilation one — exactly PCO's
two-mechanism model.

---

## 6. Scheduler (Tier-0 dependency)

A single `@nestjs/schedule` cron module (`SchedulerModule`) running daily that serves three
features so we build it once:

1. **Workflows** — find `WorkflowCard` where `status=ACTIVE AND dueAt <= now`; fire the step's
   `autoAction`, create the next `Task`, advance `currentStepId` + recompute `dueAt`; mark
   `COMPLETED` at the end.
2. **Recurring gifts** — replaces the manual `/giving/recurring/run` trigger.
3. **Scheduled communications** — flush queued `Communication`s whose send-time has arrived.

Move to **BullMQ** (delayed jobs, retries, dead-letter) only when per-tenant volume or
precise timing demands it. The cron model is enough for day-granularity follow-up.

---

## 7. API surface (NestJS, capability-gated)

```
# Forms (capability: forms:write to author; public submit is open)
GET    /forms                      list
POST   /forms                      create  (forms:write)
GET    /forms/:id                  detail + fields
PATCH  /forms/:id                  update  (forms:write)
POST   /forms/:id/fields           add/reorder fields  (forms:write)
GET    /forms/:slug/public         public render payload (no auth)
POST   /forms/:slug/submit         public submit → FormSubmission (+ consent)  (no auth)
GET    /forms/:id/submissions      list submissions  (forms:write)

# Automations (capability: workflows:write)
GET    /automations
POST   /automations                create (trigger + condition + actions)
PATCH  /automations/:id
DELETE /automations/:id

# Workflows (capability: workflows:write)
GET    /workflows
POST   /workflows                  create (+ steps)
GET    /workflows/:id              definition + step list
PATCH  /workflows/:id
GET    /workflows/:id/cards        people currently in the pipeline (the "queue")
POST   /workflows/:id/cards/:cardId/advance   manual advance / complete
DELETE /workflows/:id/cards/:cardId           remove from workflow

# Tasks (capability: depends — own tasks always visible)
GET    /tasks?assignee=me&status=TODO
PATCH  /tasks/:id                  mark done / reassign
```

**Engine internals:** an `AutomationEngineService.handleEvent(type, context)` is the single
entry point. Form-submit calls it; the scheduler calls it for `SCHEDULED`; status-change
hooks call it for `MEMBER_STATUS_CHANGED`. It loads matching `Automation`s, evaluates the
`responseField/responseValue` condition, and dispatches each `AutomationAction` through an
`ActionDispatcher` (one handler per `ActionType`, reusing the comms/group/member services).

---

## 8. Capabilities & frontend

- Add `forms:write` and `workflows:write` to **both** catalogs
  (`apps/api/src/auth/capabilities.ts`, `apps/web/src/lib/capabilities.ts`) and to the
  relevant `ROLE_PERMISSIONS` bundles in `apps/api/prisma/denominations.js`
  (`church_admin`, `district_pastor` get both; `department_leader` gets workflow *cards* via
  their existing access).
- New web feature folders: `features/forms/` (builder + submissions) and `features/workflows/`
  (pipeline board — a Kanban of `WorkflowCard`s by step, plus a "My Tasks" inbox). Both wire
  into the existing single-page shell + `can()` gating.

---

## 9. Compliance baked in (Kenya DPA 2019)

- `FormSubmission.consent` + `consentAt` capture lawful basis at collection (verified
  obligation; cross-border + registration rules in `roadmap.md` Tier 2 #7).
- Public form pages must show a short privacy notice + consent checkbox.
- Keep submission PII in the Kenya-hosted (or adequacy-approved) DB region — cheap now,
  expensive to retrofit.

---

## 10. Build slice (proposed order)

1. **Schema + migration** for the models in §3 (this doc's review gate).
2. **SchedulerModule** (§6) — start with workflow-card advancement + fold in recurring gifts.
3. **Forms API + public submit** (§7) with consent.
4. **AutomationEngineService + ActionDispatcher** (§7) reusing comms/group/member services.
5. **Workflows API + pipeline board** (web).
6. **Form builder UI** (web).
7. Seed a demo **connection card → New Believer Assimilation** workflow per denomination
   preset (extends `denominations.js`).

Verification at each step mirrors the existing handoff loop: API build, web `tsc --noEmit`,
unit tests for `AutomationEngineService` condition-eval + `ActionDispatcher`, and a live
end-to-end submit→card→task on the demo tenant.
