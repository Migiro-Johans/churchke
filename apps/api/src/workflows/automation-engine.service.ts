import { Injectable, Logger } from '@nestjs/common';
import {
  ActionType,
  AutomationTrigger,
  CardStatus,
  CommunicationChannel,
  DeliveryStatus
} from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';

/**
 * The assimilation engine. Two responsibilities, kept in one service to avoid a
 * circular dependency between "automations fire actions" and "a workflow step's
 * action is itself an automation action":
 *
 *  1. handleEvent() — runs Automations matching an event (e.g. a form submission),
 *     evaluating their response condition and dispatching their actions in order.
 *  2. Workflow cards — placing a member on a workflow, entering a step (which fires
 *     the step's autoAction + creates the human task), and advancing due cards
 *     (the scheduler hot path).
 *
 * See docs/forms-workflow-engine.md §4–§6.
 */
type ActionContext = {
  memberId?: string;
  member?: { id: string; fullName: string; email: string | null; phone: string | null } | null;
  answers?: Record<string, unknown>;
};

@Injectable()
export class AutomationEngineService {
  private readonly logger = new Logger(AutomationEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    private readonly email: EmailService
  ) {}

  // ---------------------------------------------------------------------------
  // Event entry point
  // ---------------------------------------------------------------------------

  /** Run every active automation registered for this trigger, honoring its condition. */
  async handleEvent(
    tenantId: string,
    trigger: AutomationTrigger,
    ctx: ActionContext & { formId?: string }
  ): Promise<void> {
    const automations = await this.prisma.automation.findMany({
      where: {
        tenantId,
        triggerType: trigger,
        active: true,
        ...(ctx.formId ? { formId: ctx.formId } : {})
      },
      include: { actions: { orderBy: { order: 'asc' } } }
    });

    const member = ctx.member ?? (ctx.memberId ? await this.loadMember(tenantId, ctx.memberId) : null);

    for (const automation of automations) {
      if (!this.conditionMet(automation, ctx.answers)) continue;
      for (const action of automation.actions) {
        try {
          await this.runAction(tenantId, action.type, this.asRecord(action.config), { ...ctx, member });
        } catch (err) {
          this.logger.error(`Action ${action.type} failed for automation ${automation.id}: ${String(err)}`);
        }
      }
    }
  }

  /** Fire on all submissions, or only when responseField === responseValue. */
  private conditionMet(
    automation: { responseField: string | null; responseValue: string | null },
    answers?: Record<string, unknown>
  ): boolean {
    if (!automation.responseField) return true;
    const actual = answers?.[automation.responseField];
    return actual != null && String(actual) === automation.responseValue;
  }

  // ---------------------------------------------------------------------------
  // Action dispatch
  // ---------------------------------------------------------------------------

  private async runAction(
    tenantId: string,
    type: ActionType,
    config: Record<string, unknown>,
    ctx: ActionContext
  ): Promise<void> {
    switch (type) {
      case ActionType.SEND_EMAIL:
        return this.actSendEmail(tenantId, config, ctx);
      case ActionType.SEND_SMS:
        return this.actSendSms(tenantId, config, ctx);
      case ActionType.ADD_TO_WORKFLOW:
        await this.addMemberToWorkflow(tenantId, this.str(config.workflowId), ctx.memberId);
        return;
      case ActionType.UPDATE_PROFILE:
        return this.actUpdateProfile(tenantId, config, ctx);
      case ActionType.ADD_TO_GROUP:
        return this.actAddToGroup(tenantId, config, ctx);
      case ActionType.CREATE_TASK:
        return this.actCreateTask(tenantId, config, ctx);
      case ActionType.CREATE_PASTORAL_REQUEST:
        return this.actCreatePastoralRequest(tenantId, config, ctx);
      default:
        this.logger.warn(`Unknown action type: ${String(type)}`);
    }
  }

  private async actSendEmail(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    if (!ctx.member?.email) return;
    const subject = this.render(this.str(config.subject), ctx.member);
    const body = this.render(this.str(config.body), ctx.member);
    await this.email.send({ to: ctx.member.email, subject, html: body });
    await this.logCommunication(tenantId, CommunicationChannel.EMAIL, ctx.member.email, body, subject);
  }

  private async actSendSms(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    if (!ctx.member?.phone) return;
    const body = this.render(this.str(config.body), ctx.member);
    await this.sms.send({ to: ctx.member.phone, message: body });
    await this.logCommunication(tenantId, CommunicationChannel.SMS, ctx.member.phone, body);
  }

  private async actUpdateProfile(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    if (!ctx.memberId) return;
    const allowed = ['status', 'occupation', 'address'] as const;
    const data: Record<string, string> = {};
    for (const key of allowed) {
      if (typeof config[key] === 'string') data[key] = config[key] as string;
    }
    if (!Object.keys(data).length) return;
    await this.prisma.member.updateMany({ where: { id: ctx.memberId, tenantId }, data });
  }

  private async actAddToGroup(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    const groupId = this.str(config.groupId);
    if (!groupId || !ctx.memberId) return;
    const group = await this.prisma.group.findFirst({ where: { id: groupId, tenantId }, select: { id: true } });
    if (!group) return;
    await this.prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId, memberId: ctx.memberId } },
      update: {},
      create: { groupId, memberId: ctx.memberId, role: 'MEMBER' }
    });
  }

  private async actCreateTask(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    const dueOffsetDays = typeof config.dueOffsetDays === 'number' ? config.dueOffsetDays : null;
    await this.prisma.task.create({
      data: {
        tenantId,
        title: this.str(config.title) || 'Follow up',
        description: ctx.member ? `Re: ${ctx.member.fullName}` : null,
        assigneeUserId: await this.resolveAssignee(tenantId, this.str(config.assigneeRoleKey)),
        dueDate: dueOffsetDays != null ? this.addDays(new Date(), dueOffsetDays) : null
      }
    });
  }

  private async actCreatePastoralRequest(tenantId: string, config: Record<string, unknown>, ctx: ActionContext) {
    if (!ctx.memberId) return;
    const type = this.str(config.type);
    const valid = ['VISITATION', 'PASTORAL_VISIT', 'PRAYER', 'COUNSELING', 'OTHER'];
    await this.prisma.pastoralRequest.create({
      data: {
        tenantId,
        memberId: ctx.memberId,
        type: (valid.includes(type) ? type : 'OTHER') as never,
        subject: this.str(config.subject) || null,
        details: this.str(config.details) || null
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Workflow cards
  // ---------------------------------------------------------------------------

  /** Place a member on a workflow and enter its first step. Returns the card id (or null). */
  async addMemberToWorkflow(tenantId: string, workflowId: string, memberId?: string): Promise<string | null> {
    if (!workflowId || !memberId) return null;
    const workflow = await this.prisma.workflow.findFirst({
      where: { id: workflowId, tenantId, active: true },
      include: { steps: { orderBy: { order: 'asc' }, take: 1 } }
    });
    if (!workflow) return null;

    const card = await this.prisma.workflowCard.create({
      data: { tenantId, workflowId, memberId, status: CardStatus.ACTIVE }
    });

    const firstStep = workflow.steps[0];
    if (firstStep) await this.enterStep(tenantId, card.id, firstStep.id);
    return card.id;
  }

  /** Advance a single card to its next step now (manual override), or complete it. */
  async advanceCard(tenantId: string, cardId: string): Promise<void> {
    const card = await this.prisma.workflowCard.findFirst({
      where: { id: cardId, tenantId, status: CardStatus.ACTIVE },
      include: { currentStep: true }
    });
    if (!card) return;
    await this.moveToNextStep(tenantId, card.id, card.workflowId, card.currentStep?.order ?? -1);
  }

  /** Scheduler hot path: advance every ACTIVE card whose step is now due. */
  async advanceDueWorkflowCards(tenantId: string, now = new Date()): Promise<{ advanced: number; completed: number }> {
    const due = await this.prisma.workflowCard.findMany({
      where: { tenantId, status: CardStatus.ACTIVE, dueAt: { lte: now } },
      include: { currentStep: true }
    });
    let advanced = 0;
    let completed = 0;
    for (const card of due) {
      const wasLast = await this.moveToNextStep(tenantId, card.id, card.workflowId, card.currentStep?.order ?? -1);
      if (wasLast) completed += 1;
      else advanced += 1;
    }
    return { advanced, completed };
  }

  /** Returns true if the card was completed (no further step). */
  private async moveToNextStep(
    tenantId: string,
    cardId: string,
    workflowId: string,
    currentOrder: number
  ): Promise<boolean> {
    const nextStep = await this.prisma.workflowStep.findFirst({
      where: { workflowId, order: { gt: currentOrder } },
      orderBy: { order: 'asc' }
    });
    if (!nextStep) {
      await this.prisma.workflowCard.update({
        where: { id: cardId },
        data: { status: CardStatus.COMPLETED, completedAt: new Date(), dueAt: null }
      });
      return true;
    }
    await this.enterStep(tenantId, cardId, nextStep.id);
    return false;
  }

  /** Enter a step: set it current + due date, create its task, fire its autoAction. */
  private async enterStep(tenantId: string, cardId: string, stepId: string): Promise<void> {
    const step = await this.prisma.workflowStep.findUnique({ where: { id: stepId } });
    if (!step) return;
    const dueAt = step.dueOffsetDays != null ? this.addDays(new Date(), step.dueOffsetDays) : null;

    const card = await this.prisma.workflowCard.update({
      where: { id: cardId },
      data: { currentStepId: step.id, dueAt },
      include: { member: { select: { id: true, fullName: true, email: true, phone: true } } }
    });

    await this.prisma.task.create({
      data: {
        tenantId,
        title: step.name,
        description: `Workflow follow-up for ${card.member.fullName}`,
        assigneeUserId: await this.resolveAssignee(tenantId, step.assigneeRoleKey),
        dueDate: dueAt,
        relatedType: 'WorkflowCard',
        relatedId: card.id
      }
    });

    if (step.autoAction) {
      const auto = this.asRecord(step.autoAction);
      const type = auto.type as ActionType;
      if (type) {
        await this.runAction(tenantId, type, this.asRecord(auto.config), {
          memberId: card.memberId,
          member: card.member
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private async loadMember(tenantId: string, memberId: string) {
    return this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: { id: true, fullName: true, email: true, phone: true }
    });
  }

  /** First user holding the given role key in this tenant, or null. */
  private async resolveAssignee(tenantId: string, roleKey: string | null): Promise<string | null> {
    if (!roleKey) return null;
    const role = await this.prisma.role.findUnique({
      where: { tenantId_key: { tenantId, key: roleKey } },
      select: { id: true }
    });
    if (!role) return null;
    const userRole = await this.prisma.userRole.findFirst({
      where: { roleId: role.id },
      select: { userId: true }
    });
    return userRole?.userId ?? null;
  }

  private async logCommunication(
    tenantId: string,
    channel: CommunicationChannel,
    recipient: string,
    body: string,
    subject?: string
  ) {
    await this.prisma.communication.create({
      data: {
        tenantId,
        channel,
        subject: subject ?? null,
        body,
        status: DeliveryStatus.SENT,
        sentAt: new Date(),
        deliveries: { create: { recipient, status: DeliveryStatus.SENT, deliveredAt: new Date() } }
      }
    });
  }

  /** Resolve {{firstName}} / {{fullName}} tokens against the member. */
  private render(template: string, member: { fullName: string }): string {
    const firstName = member.fullName.split(' ')[0] ?? member.fullName;
    return template.replace(/\{\{firstName\}\}/g, firstName).replace(/\{\{fullName\}\}/g, member.fullName);
  }

  private addDays(from: Date, days: number): Date {
    const next = new Date(from);
    next.setDate(next.getDate() + days);
    return next;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  }

  private str(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }
}
