import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import {
  AddDepartmentMemberDto,
  CreateActivityDto,
  CreateDepartmentDto,
  UpdateActivityDto,
  UpdateDepartmentDto
} from './dto';

type Actor = {
  actorId: string;
  tenantId: string;
  roles: string[];
};

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listDepartments(tenantId: string) {
    const departments = await this.prisma.department.findMany({
      where: { tenantId },
      include: {
        orgUnit: { select: { name: true } },
        _count: { select: { members: true, activities: true } }
      },
      orderBy: { name: 'asc' }
    });

    const leaderIds = Array.from(
      new Set(departments.map((department) => department.leaderId).filter((id): id is string => Boolean(id)))
    );
    const leaders = leaderIds.length
      ? await this.prisma.member.findMany({
          where: { tenantId, id: { in: leaderIds } },
          select: { id: true, fullName: true }
        })
      : [];
    const leaderNames = new Map(leaders.map((leader) => [leader.id, leader.fullName]));

    return departments.map((department) => ({
      id: department.id,
      name: department.name,
      objectives: department.objectives,
      budget: department.budget,
      leaderId: department.leaderId,
      leaderName: department.leaderId ? leaderNames.get(department.leaderId) ?? null : null,
      orgUnitName: department.orgUnit.name,
      memberCount: department._count.members,
      activityCount: department._count.activities
    }));
  }

  async createDepartment(actor: Actor, input: CreateDepartmentDto) {
    const orgUnit = await this.prisma.orgUnit.findFirst({
      where: { tenantId: actor.tenantId, id: input.orgUnitId },
      select: { id: true }
    });
    if (!orgUnit) throw new BadRequestException('Org unit does not belong to this tenant');

    if (input.leaderId) {
      await this.assertMemberInTenant(actor.tenantId, input.leaderId);
    }

    const department = await this.prisma.department.create({
      data: {
        tenantId: actor.tenantId,
        orgUnitId: input.orgUnitId,
        name: input.name,
        objectives: input.objectives ?? [],
        budget: input.budget !== undefined ? new Prisma.Decimal(input.budget) : undefined,
        leaderId: input.leaderId
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        action: 'departments.create',
        entity: 'Department',
        entityId: department.id,
        metadata: { name: department.name, orgUnitId: department.orgUnitId }
      }
    });

    return department;
  }

  async updateDepartment(actor: Actor, departmentId: string, input: UpdateDepartmentDto) {
    await this.findDepartment(actor.tenantId, departmentId);

    if (input.leaderId) {
      await this.assertMemberInTenant(actor.tenantId, input.leaderId);
    }

    return this.prisma.department.update({
      where: { id: departmentId },
      data: {
        name: input.name,
        objectives: input.objectives,
        budget: input.budget !== undefined ? new Prisma.Decimal(input.budget) : undefined,
        leaderId: input.leaderId
      }
    });
  }

  async deleteDepartment(actor: Actor, departmentId: string) {
    const department = await this.findDepartment(actor.tenantId, departmentId);

    const eventCount = await this.prisma.event.count({
      where: { tenantId: actor.tenantId, departmentId }
    });
    if (eventCount > 0) {
      throw new BadRequestException('Cannot delete a department that is referenced by events');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.departmentActivity.deleteMany({ where: { tenantId: actor.tenantId, departmentId } });
      await tx.departmentMember.deleteMany({ where: { departmentId } });
      await tx.department.delete({ where: { id: departmentId } });
      await tx.auditLog.create({
        data: {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          action: 'departments.delete',
          entity: 'Department',
          entityId: departmentId,
          metadata: { name: department.name }
        }
      });
    });

    return { id: departmentId };
  }

  async listMembers(tenantId: string, departmentId: string) {
    await this.findDepartment(tenantId, departmentId);

    const members = await this.prisma.departmentMember.findMany({
      where: { departmentId },
      include: {
        member: { select: { fullName: true, memberNumber: true } }
      },
      orderBy: { joinedAt: 'asc' }
    });

    return members.map((entry) => ({
      id: entry.id,
      memberId: entry.memberId,
      role: entry.role,
      joinedAt: entry.joinedAt,
      fullName: entry.member.fullName,
      memberNumber: entry.member.memberNumber
    }));
  }

  async addMember(actor: Actor, departmentId: string, input: AddDepartmentMemberDto) {
    const department = await this.findDepartment(actor.tenantId, departmentId);
    await this.assertCanManage(actor, department.leaderId);
    await this.assertMemberInTenant(actor.tenantId, input.memberId);

    const existing = await this.prisma.departmentMember.findUnique({
      where: { departmentId_memberId: { departmentId, memberId: input.memberId } }
    });
    if (existing) throw new BadRequestException('Member already belongs to this department');

    const created = await this.prisma.departmentMember.create({
      data: {
        departmentId,
        memberId: input.memberId,
        role: input.role
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        action: 'departments.member.add',
        entity: 'DepartmentMember',
        entityId: created.id,
        metadata: { departmentId, memberId: input.memberId, role: created.role }
      }
    });

    return created;
  }

  async removeMember(actor: Actor, departmentId: string, memberId: string) {
    const department = await this.findDepartment(actor.tenantId, departmentId);
    await this.assertCanManage(actor, department.leaderId);

    const existing = await this.prisma.departmentMember.findUnique({
      where: { departmentId_memberId: { departmentId, memberId } }
    });
    if (!existing) throw new NotFoundException('Department member not found');

    await this.prisma.departmentMember.delete({ where: { id: existing.id } });

    await this.prisma.auditLog.create({
      data: {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        action: 'departments.member.remove',
        entity: 'DepartmentMember',
        entityId: existing.id,
        metadata: { departmentId, memberId }
      }
    });

    return { id: existing.id };
  }

  async listActivities(tenantId: string, departmentId: string, churchYear?: number) {
    await this.findDepartment(tenantId, departmentId);

    return this.prisma.departmentActivity.findMany({
      where: { tenantId, departmentId, churchYear },
      orderBy: [{ churchYear: 'desc' }, { createdAt: 'desc' }]
    });
  }

  async createActivity(actor: Actor, departmentId: string, input: CreateActivityDto) {
    const department = await this.findDepartment(actor.tenantId, departmentId);
    await this.assertCanManage(actor, department.leaderId);

    return this.prisma.departmentActivity.create({
      data: {
        tenantId: actor.tenantId,
        departmentId,
        title: input.title,
        churchYear: input.churchYear,
        description: input.description,
        activityDate: input.activityDate ? new Date(input.activityDate) : undefined,
        budgetedAmount: input.budgetedAmount !== undefined ? new Prisma.Decimal(input.budgetedAmount) : undefined,
        status: input.status
      }
    });
  }

  async updateActivity(actor: Actor, activityId: string, input: UpdateActivityDto) {
    const activity = await this.prisma.departmentActivity.findFirst({
      where: { id: activityId, tenantId: actor.tenantId },
      include: { department: { select: { leaderId: true } } }
    });
    if (!activity) throw new NotFoundException('Activity not found');
    await this.assertCanManage(actor, activity.department.leaderId);

    return this.prisma.departmentActivity.update({
      where: { id: activityId },
      data: {
        title: input.title,
        status: input.status,
        actualAmount: input.actualAmount !== undefined ? new Prisma.Decimal(input.actualAmount) : undefined,
        activityDate: input.activityDate ? new Date(input.activityDate) : undefined,
        budgetedAmount: input.budgetedAmount !== undefined ? new Prisma.Decimal(input.budgetedAmount) : undefined
      }
    });
  }

  async budgetSummary(tenantId: string, departmentId: string, churchYear?: number) {
    const department = await this.findDepartment(tenantId, departmentId);

    const activities = await this.prisma.departmentActivity.findMany({
      where: { tenantId, departmentId, churchYear },
      orderBy: [{ churchYear: 'desc' }, { createdAt: 'desc' }]
    });

    let totalBudgeted = new Prisma.Decimal(0);
    let totalActual = new Prisma.Decimal(0);
    const byActivity = activities.map((activity) => {
      totalBudgeted = totalBudgeted.add(activity.budgetedAmount);
      totalActual = totalActual.add(activity.actualAmount);
      return {
        id: activity.id,
        title: activity.title,
        churchYear: activity.churchYear,
        status: activity.status,
        budgetedAmount: activity.budgetedAmount,
        actualAmount: activity.actualAmount,
        variance: activity.budgetedAmount.sub(activity.actualAmount)
      };
    });

    return {
      budget: department.budget,
      totalBudgeted,
      totalActual,
      variance: totalBudgeted.sub(totalActual),
      byActivity
    };
  }

  private async findDepartment(tenantId: string, departmentId: string) {
    const department = await this.prisma.department.findFirst({
      where: { id: departmentId, tenantId }
    });
    if (!department) throw new NotFoundException('Department not found');
    return department;
  }

  private async assertMemberInTenant(tenantId: string, memberId: string) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: { id: true }
    });
    if (!member) throw new BadRequestException('Member does not belong to this tenant');
    return member;
  }

  // church_admin/platform_admin may always manage; a department_leader may only
  // manage departments they lead (department.leaderId equals their own memberId).
  private async assertCanManage(actor: Actor, leaderId: string | null) {
    if (actor.roles.includes('church_admin') || actor.roles.includes('platform_admin')) return;
    if (actor.roles.includes('department_leader') && leaderId) {
      const user = await this.prisma.user.findFirst({
        where: { id: actor.actorId, tenantId: actor.tenantId },
        select: { memberId: true }
      });
      if (user?.memberId && user.memberId === leaderId) return;
    }
    throw new ForbiddenException('You are not allowed to manage this department');
  }
}
