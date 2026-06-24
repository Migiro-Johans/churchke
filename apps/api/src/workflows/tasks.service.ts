import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { UpdateTaskDto } from './dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tasks for a tenant; optionally only those assigned to the calling user. */
  async list(tenantId: string, opts: { assigneeUserId?: string; status?: string }) {
    const status = this.toStatus(opts.status);
    const tasks = await this.prisma.task.findMany({
      where: {
        tenantId,
        ...(opts.assigneeUserId ? { assigneeUserId: opts.assigneeUserId } : {}),
        ...(status ? { status } : {})
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }]
    });
    return tasks;
  }

  async update(tenantId: string, id: string, input: UpdateTaskDto) {
    const task = await this.prisma.task.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.task.update({
      where: { id },
      data: {
        status: this.toStatus(input.status),
        assigneeUserId: input.assigneeUserId
      }
    });
  }

  private toStatus(value?: string): TaskStatus | undefined {
    if (!value) return undefined;
    return (Object.values(TaskStatus) as string[]).includes(value) ? (value as TaskStatus) : undefined;
  }
}
