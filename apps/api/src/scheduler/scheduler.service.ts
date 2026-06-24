import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../common/prisma.service';
import { RecurringGivingService } from '../giving/recurring-giving.service';
import { AutomationEngineService } from '../workflows/automation-engine.service';

/**
 * The single daily scheduler. One cron serves three features so we build the
 * plumbing once (docs/forms-workflow-engine.md §6):
 *   1. advance due WorkflowCards (the assimilation pipeline),
 *   2. process due recurring gifts (replaces the manual /giving/recurring/run trigger),
 *   3. (future) flush scheduled communications.
 *
 * Each tenant is processed independently so one tenant's failure can't abort the
 * batch. Swap to BullMQ when per-tenant volume or sub-day timing demands it.
 */
@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: AutomationEngineService,
    private readonly recurring: RecurringGivingService
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDaily(): Promise<void> {
    const tenants = await this.prisma.tenant.findMany({ select: { id: true } });
    this.logger.log(`Daily run starting for ${tenants.length} tenant(s)`);
    for (const { id: tenantId } of tenants) {
      await this.runForTenant(tenantId);
    }
    this.logger.log('Daily run complete');
  }

  /** Exposed for tests and a future manual "run now" admin action. */
  async runForTenant(tenantId: string, now = new Date()): Promise<void> {
    try {
      const cards = await this.engine.advanceDueWorkflowCards(tenantId, now);
      const gifts = await this.recurring.processDue(tenantId, now);
      this.logger.log(
        `tenant=${tenantId} cards(advanced=${cards.advanced},completed=${cards.completed}) ` +
          `gifts(due=${gifts.due},processed=${gifts.processed},failed=${gifts.failed})`
      );
    } catch (err) {
      this.logger.error(`Scheduler failed for tenant ${tenantId}: ${String(err)}`);
    }
  }
}
