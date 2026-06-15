import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Models that carry a `tenantId` column and must therefore be scoped per tenant.
 * Keep this list in sync with `apps/api/prisma/schema.prisma` — any model with a
 * `tenantId` field belongs here.
 */
const TENANT_SCOPED_MODELS = new Set<string>([
  'OrgUnit',
  'User',
  'Role',
  'Family',
  'Member',
  'Department',
  'Fund',
  'Account',
  'Contribution',
  'JournalEntry',
  'Project',
  'Pledge',
  'Event',
  'AttendanceRecord',
  'Communication',
  'AuditLog',
]);

/**
 * Read/aggregate actions whose `where` clause we inspect for a `tenantId`.
 * Single-row-by-id writes (create/update/delete/upsert/findUnique) are excluded
 * because they target a primary key and are not bulk cross-tenant leak vectors.
 */
const GUARDED_OPERATIONS = new Set<string>([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'updateMany',
  'deleteMany',
  'aggregate',
  'groupBy',
  'count',
]);

/**
 * Best-effort check for whether a `where` clause constrains results by
 * `tenantId` — directly or nested inside AND/OR/NOT combinators. We deliberately
 * do not descend into relation filters; the goal is a heuristic guardrail, not a
 * proof.
 */
function whereHasTenantId(where: unknown): boolean {
  if (!where || typeof where !== 'object') {
    return false;
  }

  const record = where as Record<string, unknown>;

  if ('tenantId' in record && record.tenantId !== undefined) {
    return true;
  }

  for (const key of ['AND', 'OR', 'NOT'] as const) {
    const branch = record[key];
    if (Array.isArray(branch)) {
      if (branch.some((clause) => whereHasTenantId(clause))) {
        return true;
      }
    } else if (branch && typeof branch === 'object') {
      if (whereHasTenantId(branch)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * PrismaService — application-wide Prisma client.
 *
 * DEFENSE-IN-DEPTH GUARDRAIL: this service installs a Prisma middleware that
 * emits a Nest `Logger.warn(...)` whenever a bulk read/aggregate runs against a
 * tenant-scoped model WITHOUT a `tenantId` in its `where` clause. This gives us
 * observability on missed tenant scoping without changing behavior — it NEVER
 * throws, so legitimate internal lookups (e.g. auth by email/id) keep working.
 * It is a safety net for catching omissions, NOT a substitute for passing
 * `tenantId` explicitly in every query.
 *
 * The eventual hardening should be Postgres Row-Level Security (RLS) so tenant
 * isolation is enforced by the database regardless of application-layer bugs.
 *
 * Implementation note: the legacy `$use` middleware API has been removed from
 * the generated client in this Prisma version, so the guardrail is implemented
 * with the `$extends` "query" component (`$allModels.$allOperations`). Because
 * `$extends` returns a structurally different client that does not graft back
 * onto a `PrismaClient` subclass, the constructor returns a `Proxy` that
 * forwards all access to the extended client. The declared type of this service
 * therefore stays exactly `PrismaService extends PrismaClient`, so existing call
 * sites such as `this.prisma.member.findMany(...)` compile and run unchanged
 * while the query hook still runs.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super();

    const logger = this.logger;
    const extended = this.$extends({
      query: {
        $allModels: {
          $allOperations({ model, operation, args, query }) {
            if (
              model &&
              TENANT_SCOPED_MODELS.has(model) &&
              GUARDED_OPERATIONS.has(operation) &&
              !whereHasTenantId((args as { where?: unknown } | undefined)?.where)
            ) {
              logger.warn(
                `Tenant-scoped query without tenantId filter: ${model}.${operation}() — ` +
                  'verify this is intentional; queries on tenant-scoped models should ' +
                  'include tenantId in their where clause.',
              );
            }

            return query(args);
          },
        },
      },
    });

    // The extended client is structurally a Prisma client (model delegates,
    // $connect/$disconnect, etc.) but with a different ("dynamic") type. Forward
    // every property access on this instance to it so the guardrail applies to
    // ALL queries (model delegates are own-properties on the base instance, so
    // they must be routed to the extended client, not the un-extended `this`).
    // Only members genuinely declared on this class are handled locally.
    const localMembers = new Set<string | symbol>([
      'logger',
      'onModuleInit',
      'onModuleDestroy',
    ]);

    return new Proxy(this, {
      get(target, prop, receiver) {
        if (localMembers.has(prop)) {
          const local = Reflect.get(target, prop, receiver);
          return typeof local === 'function' ? local.bind(receiver) : local;
        }
        const value = (extended as Record<string | symbol, unknown>)[prop];
        return typeof value === 'function' ? value.bind(extended) : value;
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
