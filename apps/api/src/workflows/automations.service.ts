import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { CreateAutomationDto, UpdateAutomationDto, AutomationActionDto } from './dto';

@Injectable()
export class AutomationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    const automations = await this.prisma.automation.findMany({
      where: { tenantId },
      include: {
        actions: { orderBy: { order: 'asc' } },
        form: { select: { name: true } },
        _count: { select: { actions: true } }
      },
      orderBy: [{ active: 'desc' }, { name: 'asc' }]
    });
    return automations.map((a) => ({
      id: a.id,
      name: a.name,
      triggerType: a.triggerType,
      formId: a.formId,
      formName: a.form?.name ?? null,
      responseField: a.responseField,
      responseValue: a.responseValue,
      active: a.active,
      actions: a.actions.map((act) => ({ type: act.type, config: act.config }))
    }));
  }

  async create(tenantId: string, input: CreateAutomationDto) {
    if (input.triggerType === 'FORM_SUBMITTED') {
      if (!input.formId) throw new BadRequestException('formId is required for FORM_SUBMITTED automations');
      const form = await this.prisma.form.findFirst({ where: { id: input.formId, tenantId }, select: { id: true } });
      if (!form) throw new BadRequestException('Form does not belong to this tenant');
    }
    return this.prisma.automation.create({
      data: {
        tenantId,
        name: input.name,
        triggerType: input.triggerType,
        formId: input.formId,
        responseField: input.responseField,
        responseValue: input.responseValue,
        actions: { create: this.mapActions(input.actions) }
      },
      include: { actions: { orderBy: { order: 'asc' } } }
    });
  }

  async update(tenantId: string, id: string, input: UpdateAutomationDto) {
    await this.find(tenantId, id);
    if (input.actions) {
      await this.prisma.automationAction.deleteMany({ where: { automationId: id } });
    }
    return this.prisma.automation.update({
      where: { id },
      data: {
        name: input.name,
        active: input.active,
        responseField: input.responseField,
        responseValue: input.responseValue,
        actions: input.actions ? { create: this.mapActions(input.actions) } : undefined
      },
      include: { actions: { orderBy: { order: 'asc' } } }
    });
  }

  async remove(tenantId: string, id: string) {
    await this.find(tenantId, id);
    await this.prisma.$transaction([
      this.prisma.automationAction.deleteMany({ where: { automationId: id } }),
      this.prisma.automation.delete({ where: { id } })
    ]);
    return { id, deleted: true };
  }

  private async find(tenantId: string, id: string) {
    const automation = await this.prisma.automation.findFirst({ where: { id, tenantId } });
    if (!automation) throw new NotFoundException('Automation not found');
    return automation;
  }

  private mapActions(actions: AutomationActionDto[]): Prisma.AutomationActionCreateWithoutAutomationInput[] {
    return actions.map((action, index) => ({
      order: index,
      type: action.type,
      config: (action.config ?? {}) as Prisma.InputJsonValue
    }));
  }
}
