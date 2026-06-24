import { Injectable, NotFoundException } from '@nestjs/common';
import { CardStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AutomationEngineService } from './automation-engine.service';
import { CreateWorkflowDto, UpdateWorkflowDto, WorkflowStepDto } from './dto';

@Injectable()
export class WorkflowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: AutomationEngineService
  ) {}

  async list(tenantId: string) {
    const workflows = await this.prisma.workflow.findMany({
      where: { tenantId },
      include: {
        _count: { select: { steps: true, cards: { where: { status: CardStatus.ACTIVE } } } }
      },
      orderBy: [{ active: 'desc' }, { name: 'asc' }]
    });
    return workflows.map((w) => ({
      id: w.id,
      name: w.name,
      description: w.description,
      active: w.active,
      stepCount: w._count.steps,
      activeCards: w._count.cards
    }));
  }

  async get(tenantId: string, id: string) {
    const workflow = await this.prisma.workflow.findFirst({
      where: { id, tenantId },
      include: { steps: { orderBy: { order: 'asc' } } }
    });
    if (!workflow) throw new NotFoundException('Workflow not found');
    return workflow;
  }

  async create(tenantId: string, input: CreateWorkflowDto) {
    return this.prisma.workflow.create({
      data: {
        tenantId,
        name: input.name,
        description: input.description,
        steps: input.steps?.length ? { create: this.mapSteps(input.steps) } : undefined
      },
      include: { steps: { orderBy: { order: 'asc' } } }
    });
  }

  async update(tenantId: string, id: string, input: UpdateWorkflowDto) {
    await this.get(tenantId, id);
    // A provided step list replaces the whole ordered set.
    if (input.steps) {
      await this.prisma.workflowStep.deleteMany({ where: { workflowId: id } });
    }
    return this.prisma.workflow.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        active: input.active,
        steps: input.steps ? { create: this.mapSteps(input.steps) } : undefined
      },
      include: { steps: { orderBy: { order: 'asc' } } }
    });
  }

  /** The pipeline board: members currently moving through this workflow. */
  async listCards(tenantId: string, workflowId: string) {
    await this.get(tenantId, workflowId);
    const cards = await this.prisma.workflowCard.findMany({
      where: { tenantId, workflowId },
      include: {
        member: { select: { fullName: true, memberNumber: true } },
        currentStep: { select: { name: true, order: true } }
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }]
    });
    return cards.map((c) => ({
      id: c.id,
      memberName: c.member.fullName,
      memberNumber: c.member.memberNumber,
      status: c.status,
      currentStep: c.currentStep?.name ?? null,
      currentStepOrder: c.currentStep?.order ?? null,
      dueAt: c.dueAt,
      enteredAt: c.enteredAt,
      completedAt: c.completedAt
    }));
  }

  async addCard(tenantId: string, workflowId: string, memberId: string) {
    await this.get(tenantId, workflowId);
    const member = await this.prisma.member.findFirst({ where: { id: memberId, tenantId }, select: { id: true } });
    if (!member) throw new NotFoundException('Member not found');
    const cardId = await this.engine.addMemberToWorkflow(tenantId, workflowId, memberId);
    return { cardId };
  }

  async advanceCard(tenantId: string, workflowId: string, cardId: string) {
    await this.get(tenantId, workflowId);
    await this.engine.advanceCard(tenantId, cardId);
    return { cardId, advanced: true };
  }

  async removeCard(tenantId: string, workflowId: string, cardId: string) {
    await this.get(tenantId, workflowId);
    await this.prisma.workflowCard.updateMany({
      where: { id: cardId, tenantId, workflowId },
      data: { status: CardStatus.REMOVED, dueAt: null }
    });
    return { cardId, removed: true };
  }

  private mapSteps(steps: WorkflowStepDto[]): Prisma.WorkflowStepCreateWithoutWorkflowInput[] {
    return steps.map((step, index) => ({
      order: index,
      name: step.name,
      assigneeRoleKey: step.assigneeRoleKey,
      dueOffsetDays: step.dueOffsetDays,
      autoAction: (step.autoAction ?? undefined) as Prisma.InputJsonValue | undefined
    }));
  }
}
