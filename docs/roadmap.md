# ChurchKE — Product Roadmap & Gap Analysis

> Benchmarked against the leading church-management systems (Planning Center, Tithe.ly,
> Breeze, Rock RMS, Church Community Builder, Realm/ACS, Elvanto, ChurchTrac, FaithTeams,
> Servant Keeper) and scoped for the Kenya / East-Africa market. Citations in
> [`forms-workflow-engine.md`](./forms-workflow-engine.md) and inline below.

## Diagnosis

ChurchKE today is a strong **administrative & financial ERP backbone**: membership,
double-entry accounting, giving (incl. recurring), attendance, departments, groups,
projects, communications broadcast, a member portal, and a genuinely differentiated
**multi-denomination + capability-driven RBAC** foundation.

What mature ChMS mostly sell — and where we are thin — is the **weekly operational loop**:
check-in, volunteer serving, worship planning, and the **first-time-visitor → member
follow-up engine**. That loop is ~60% of why churches pay. The one-line summary:

> **We've built the ERP; we haven't built the "Sunday."**

Legend: ✅ have · 🟡 shallow · ❌ missing

---

## Tier 0 — Close what's already open (foundation leaks)

These are prerequisites; several Tier-1 features can't exist without them.

- ❌ **Background job scheduler.** Today only a manual `/giving/recurring/run` trigger
  exists. Workflows, scheduled comms, statements, and recurring gifts all need a cron/queue.
  Recommend `@nestjs/schedule` for MVP, BullMQ when volume demands.
- 🟡 **`@Roles` → `@RequirePermission` migration.** Frontend gates on capabilities; most API
  controllers still authorize by role key. Live security gap (see `handoff.md`).
- ❌ **Org-scope enforcement.** `UserRole.orgUnitId` is stored but not enforced — a unit
  leader can act on other units. Capabilities are tenant-global.
- ❌ **Phase-3 authoring UI** (organogram builder / role editor / assignment). Without it the
  denomination + RBAC power is dev-only.
- 🟡 **Keep the two capability catalogs in sync** (`apps/api/src/auth/capabilities.ts` and
  `apps/web/src/lib/capabilities.ts`). Consider extracting to a shared package.

---

## Tier 1 — Table stakes we're missing (the biggest "shallow" gaps)

1. **Follow-up Forms + Workflows / automation engine** ⭐ *(chosen first pillar — see
   [`forms-workflow-engine.md`](./forms-workflow-engine.md))*. The assimilation engine:
   connection cards, form builder, and visitor→member journeys. Ties People, comms, and
   lifecycle together. Reference models: Planning Center Automations + Workflows, Rock RMS
   Activities/Actions + Connection Requests.
2. **Child check-in + safeguarding.** Guardian matching, secure printed pickup tags,
   room ratio limits, allergy/medical flags. Biggest self-contained functional hole.
   Current attendance is event-level only — unsafe for kids' ministry.
3. **Volunteer scheduling / serving.** Entire missing pillar (cf. Planning Center *Services*).
   Teams, positions, rosters, availability/blockouts, confirm/decline, reminders, swaps.
   Leverages the unused `Member.skills` field.
4. **Real M-Pesa / USSD giving + annual statements.** Wire Daraja STK push + C2B
   (`integrations/payment.service.ts` is a mock today); USSD/SMS give; batch-generate annual
   tax statements. Converts our finance strength into what members actually touch.
5. **Per-meeting group attendance + leader self-service tools.** Today `Group` has a roster
   but no per-meeting attendance; leaders need to mark attendance + message their group
   without admin access.

### People/membership depth (folds into Tier 1)
- ❌ **Custom fields** per tenant (fits the per-tenant config pattern already used for org
  levels and member statuses).
- ❌ **Tags / smart lists / saved segments** (dynamic membership).
- ❌ **Notes & contact log** with confidentiality levels.
- ❌ **Duplicate detection & merge** (data hygiene — every real ChMS has this).
- ❌ **Member lifecycle / discipleship pathway** (visitor → attender → member → baptized →
  serving → leader). Partly modeled via `MemberStatusDefinition`; needs stage tracking.
- ❌ **Photos / printable + online directory.**
- 🟡 **Households done right** (head of household, typed relationships) — `Family` is flat today.

---

## Tier 2 — Regional moat (our right-to-win vs US incumbents)

6. **Hierarchical / denominational roll-up reporting.** Consolidated stats across churches
   up the `OrgUnit` tree (conference/diocese view). Natural fit for our multi-tenant + org
   model; a real competitive edge regionally.
7. **Kenya Data Protection Act 2019 compliance.** ODPC registration (turnover ≥ KES 5M **or**
   ≥ 10 employees, separately per controller/processor role); 72h breach notification (48h
   processor→controller); cross-border transfer restrictions → **host DB in an adequate
   region**; consent capture on data collection. Global ChMS do not natively serve this.
8. **SMS-first + two-way SMS on local gateways.** Twilio SMS is ~3.9× US price in Kenya;
   US-built ChMS are structurally mispriced. Local SMS gateway + USSD + offline-first is the
   wedge. Add two-way SMS (members reply), preferences/opt-out.
9. **Engagement scoring** (attendance + giving + serving + groups → at-risk flags) and
   **trend reporting** (attendance over time, giving YoY, assimilation funnel).

---

## Tier 3 — Differentiate

- **Worship / service planning** (run sheet, song library + CCLI reporting, setlists).
- **Native mobile app / PWA + push** (`CommunicationChannel.PUSH` enum exists, unbuilt);
  in-app directory, RSVP, give, check-in; **offline-first** for low-connectivity contexts.
- **Events**: registration & ticketing (`Event.ticketed` exists, unbuilt), public calendar,
  room/resource booking, recurring events.
- **Pastoral care depth**: prayer wall, care plans/visitation scheduling, confidential
  counseling notes (needs field-level security), sacrament/milestone records with certificates.
- **AI**: sermon transcription + search, natural-language People search, giving-lapse
  detection, AI-drafted comms, pastoral-care triage.
- **Multi-site/campus UX** (the `OrgUnit` tree can model it; needs campus-scoped dashboards).
- **Self-service data import** (CSV with mapping + dedupe) — the #1 switching-cost blocker.
- **Public API + webhooks** for tenants/integrators.

---

## Competitive notes from the benchmark

- **Planning Center** — category leader for the operational loop (Services scheduling,
  Check-Ins, Forms→Automations→Workflows). Config-first, easiest to author. Modular pricing
  (People module free).
- **Rock RMS** — most powerful/extensible (open source). Activity/Action workflows, data
  views, Connection pipelines. Technical to operate.
- **Breeze** — simple/affordable; hybrid follow-ups (some automation, not workflow-less).
  Scales poorly past ~500 members, no mobile app.
- **Tithe.ly** — giving-first + native app + payment rails.
- **East Africa gap** — none of the incumbents do M-Pesa/USSD, SMS-first pricing, offline,
  or Kenya DPA well. That intersection is ChurchKE's defensible position.

### Open questions (not resolved by the research pass)
- CCB process queues, Elvanto/Tithe.ly follow-ups, Realm/ACS assimilation depth (sources
  filtered as low-quality; re-run a focused pass if these matter).
- Current pricing tiers per system and the viable Kenya/East-Africa price point.
- Real-world UX + reconciliation patterns for USSD/SMS giving at scale.

---

## Build order (recommendation)

```
Tier 0 scheduler ──► Tier 1 #1 Forms + Workflows ──► #2 Check-in ──► #4 M-Pesa/statements
        │                     │
        └── #1 also unblocks ─┘ (scheduled comms, lifecycle automation)
Tier 2 (#7 DPA, #8 SMS-first) run in parallel as cross-cutting platform work.
```

First pillar in flight: **Forms + Workflows** — full design in
[`forms-workflow-engine.md`](./forms-workflow-engine.md).
