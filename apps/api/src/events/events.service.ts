import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { CreateEventDto, UpdateEventDto } from './dto';

type EventScope = 'upcoming' | 'past' | 'all';

const eventInclude = {
  orgUnit: { select: { name: true } },
  department: { select: { name: true } },
  _count: { select: { attendance: true } }
} satisfies Prisma.EventInclude;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(tenantId: string, scope: EventScope = 'all') {
    const now = new Date();
    const where: Prisma.EventWhereInput = { tenantId };
    let orderBy: Prisma.EventOrderByWithRelationInput = { startsAt: 'desc' };

    if (scope === 'upcoming') {
      where.startsAt = { gte: now };
      orderBy = { startsAt: 'asc' };
    } else if (scope === 'past') {
      where.startsAt = { lt: now };
      orderBy = { startsAt: 'desc' };
    }

    const events = await this.prisma.event.findMany({
      where,
      include: eventInclude,
      orderBy
    });

    return events.map((event) => this.toListView(event));
  }

  async getEvent(tenantId: string, eventId: string) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, tenantId },
      include: eventInclude
    });
    if (!event) throw new NotFoundException('Event not found');
    return this.toListView(event);
  }

  async createEvent(tenantId: string, actorId: string, input: CreateEventDto) {
    await this.assertOrgUnit(tenantId, input.orgUnitId);
    await this.assertDepartment(tenantId, input.departmentId);

    const event = await this.prisma.event.create({
      data: {
        tenantId,
        orgUnitId: input.orgUnitId,
        departmentId: input.departmentId,
        name: input.name,
        type: input.type,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
        capacity: input.capacity,
        ticketed: input.ticketed
      },
      include: eventInclude
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'events.create',
        entity: 'Event',
        entityId: event.id,
        metadata: {
          name: event.name,
          type: event.type,
          orgUnitId: event.orgUnitId,
          departmentId: event.departmentId ?? null
        }
      }
    });

    return this.toListView(event);
  }

  async updateEvent(tenantId: string, eventId: string, input: UpdateEventDto) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, tenantId }
    });
    if (!existing) throw new NotFoundException('Event not found');

    if (input.orgUnitId) await this.assertOrgUnit(tenantId, input.orgUnitId);
    if (input.departmentId) await this.assertDepartment(tenantId, input.departmentId);

    const event = await this.prisma.event.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        type: input.type,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
        orgUnitId: input.orgUnitId,
        departmentId: input.departmentId,
        capacity: input.capacity,
        ticketed: input.ticketed
      },
      include: eventInclude
    });

    return this.toListView(event);
  }

  async deleteEvent(tenantId: string, eventId: string, actorId: string) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, tenantId }
    });
    if (!existing) throw new NotFoundException('Event not found');

    const deleted = await this.prisma.$transaction(async (tx) => {
      const attendance = await tx.attendanceRecord.deleteMany({
        where: { tenantId, eventId: existing.id }
      });

      await tx.event.delete({ where: { id: existing.id } });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId,
          action: 'events.delete',
          entity: 'Event',
          entityId: existing.id,
          metadata: {
            name: existing.name,
            attendanceRemoved: attendance.count
          }
        }
      });

      return { id: existing.id, attendanceRemoved: attendance.count };
    });

    return deleted;
  }

  private toListView(event: Prisma.EventGetPayload<{ include: typeof eventInclude }>) {
    return {
      id: event.id,
      name: event.name,
      type: event.type,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      capacity: event.capacity,
      ticketed: event.ticketed,
      orgUnit: event.orgUnit.name,
      department: event.department?.name ?? null,
      attendanceCount: event._count.attendance
    };
  }

  private async assertOrgUnit(tenantId: string, orgUnitId: string) {
    const orgUnit = await this.prisma.orgUnit.findFirst({
      where: { id: orgUnitId, tenantId }
    });
    if (!orgUnit) throw new BadRequestException('Organization unit not found');
  }

  private async assertDepartment(tenantId: string, departmentId?: string) {
    if (!departmentId) return;
    const department = await this.prisma.department.findFirst({
      where: { id: departmentId, tenantId }
    });
    if (!department) throw new BadRequestException('Department not found');
  }
}
