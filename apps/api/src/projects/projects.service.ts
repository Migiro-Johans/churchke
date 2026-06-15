import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import {
  CreateMilestoneDto,
  CreateProjectDto,
  CreateTaskDto,
  UpdateMilestoneDto,
  UpdateProjectDto,
  UpdateTaskDto
} from './dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async listProjects(tenantId: string) {
    const projects = await this.prisma.project.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        category: true,
        budget: true,
        raised: true,
        spent: true,
        progressPct: true,
        status: true,
        startDate: true,
        endDate: true,
        orgUnit: { select: { name: true } },
        _count: { select: { tasks: true, milestones: true } }
      },
      orderBy: { name: 'asc' }
    });

    return projects.map((project) => ({
      id: project.id,
      name: project.name,
      category: project.category,
      budget: project.budget,
      raised: project.raised,
      spent: project.spent,
      progressPct: project.progressPct,
      status: project.status,
      startDate: project.startDate,
      endDate: project.endDate,
      orgUnitName: project.orgUnit.name,
      taskCount: project._count.tasks,
      milestoneCount: project._count.milestones
    }));
  }

  async getProject(tenantId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, tenantId },
      include: {
        orgUnit: { select: { code: true, name: true, level: true } },
        milestones: { orderBy: { dueDate: 'asc' } },
        tasks: {
          include: { assignee: { select: { memberNumber: true, fullName: true } } },
          orderBy: { createdAt: 'desc' }
        },
        pledges: {
          include: {
            member: { select: { memberNumber: true, fullName: true } },
            fund: { select: { code: true, name: true } }
          }
        }
      }
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async createProject(tenantId: string, actorId: string, input: CreateProjectDto) {
    const orgUnit = await this.prisma.orgUnit.findFirst({
      where: { id: input.orgUnitId, tenantId }
    });
    if (!orgUnit) throw new NotFoundException('Organization unit not found');

    const project = await this.prisma.project.create({
      data: {
        tenantId,
        orgUnitId: input.orgUnitId,
        name: input.name,
        category: input.category,
        budget: input.budget,
        status: input.status,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
        endDate: input.endDate ? new Date(input.endDate) : undefined
      },
      include: { orgUnit: { select: { code: true, name: true, level: true } } }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'projects.create',
        entity: 'Project',
        entityId: project.id,
        metadata: {
          name: project.name,
          category: project.category,
          budget: project.budget.toString()
        }
      }
    });

    return project;
  }

  async updateProject(tenantId: string, projectId: string, input: UpdateProjectDto) {
    await this.assertProject(tenantId, projectId);

    return this.prisma.project.update({
      where: { id: projectId },
      data: {
        name: input.name,
        category: input.category,
        budget: input.budget,
        raised: input.raised,
        spent: input.spent,
        progressPct: input.progressPct,
        status: input.status,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
        endDate: input.endDate ? new Date(input.endDate) : undefined
      },
      include: { orgUnit: { select: { code: true, name: true, level: true } } }
    });
  }

  async deleteProject(tenantId: string, projectId: string, actorId: string) {
    await this.assertProject(tenantId, projectId);

    return this.prisma.$transaction(async (tx) => {
      await tx.projectTask.deleteMany({ where: { tenantId, projectId } });
      await tx.milestone.deleteMany({ where: { projectId } });
      await tx.pledge.deleteMany({ where: { tenantId, projectId } });
      const project = await tx.project.delete({ where: { id: projectId } });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId,
          action: 'projects.delete',
          entity: 'Project',
          entityId: projectId,
          metadata: { name: project.name }
        }
      });

      return { id: project.id };
    });
  }

  async listTasks(tenantId: string, projectId: string) {
    await this.assertProject(tenantId, projectId);

    return this.prisma.projectTask.findMany({
      where: { tenantId, projectId },
      include: { assignee: { select: { memberNumber: true, fullName: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }

  async createTask(tenantId: string, projectId: string, input: CreateTaskDto) {
    await this.assertProject(tenantId, projectId);
    await this.assertMember(tenantId, input.assigneeMemberId);

    return this.prisma.projectTask.create({
      data: {
        tenantId,
        projectId,
        title: input.title,
        description: input.description,
        assigneeMemberId: input.assigneeMemberId,
        status: input.status,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined
      },
      include: { assignee: { select: { memberNumber: true, fullName: true } } }
    });
  }

  async updateTask(tenantId: string, taskId: string, input: UpdateTaskDto) {
    const task = await this.prisma.projectTask.findFirst({ where: { id: taskId, tenantId } });
    if (!task) throw new NotFoundException('Task not found');
    await this.assertMember(tenantId, input.assigneeMemberId);

    return this.prisma.projectTask.update({
      where: { id: taskId },
      data: {
        title: input.title,
        description: input.description,
        status: input.status,
        assigneeMemberId: input.assigneeMemberId,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined
      },
      include: { assignee: { select: { memberNumber: true, fullName: true } } }
    });
  }

  async deleteTask(tenantId: string, taskId: string) {
    const task = await this.prisma.projectTask.findFirst({ where: { id: taskId, tenantId } });
    if (!task) throw new NotFoundException('Task not found');

    await this.prisma.projectTask.delete({ where: { id: taskId } });
    return { id: taskId };
  }

  async createMilestone(tenantId: string, projectId: string, input: CreateMilestoneDto) {
    await this.assertProject(tenantId, projectId);

    return this.prisma.milestone.create({
      data: {
        projectId,
        name: input.name,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined
      }
    });
  }

  async updateMilestone(tenantId: string, milestoneId: string, input: UpdateMilestoneDto) {
    const milestone = await this.prisma.milestone.findFirst({
      where: { id: milestoneId, project: { tenantId } }
    });
    if (!milestone) throw new NotFoundException('Milestone not found');

    return this.prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        completed: input.completed,
        name: input.name,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined
      }
    });
  }

  private async assertProject(tenantId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({ where: { id: projectId, tenantId } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  private async assertMember(tenantId: string, memberId?: string) {
    if (!memberId) return;
    const member = await this.prisma.member.findFirst({ where: { id: memberId, tenantId } });
    if (!member) throw new NotFoundException('Member not found');
  }
}
