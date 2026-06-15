import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { BulkCheckInDto, CheckInDto } from './dto';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(tenantId: string, from?: string, to?: string, take = 50) {
    const startsAt =
      from || to
        ? {
            gte: from ? new Date(from) : undefined,
            lte: to ? new Date(to) : undefined
          }
        : undefined;

    const events = await this.prisma.event.findMany({
      where: { tenantId, startsAt },
      select: {
        id: true,
        name: true,
        type: true,
        startsAt: true,
        department: { select: { name: true } }
      },
      orderBy: { startsAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });

    return events.map((event) => ({
      id: event.id,
      name: event.name,
      type: event.type,
      startsAt: event.startsAt,
      department: event.department?.name ?? null
    }));
  }

  async checkIn(tenantId: string, actorId: string, input: CheckInDto) {
    const event = await this.findEvent(tenantId, input.eventId);
    const member = await this.findMember(tenantId, input.memberId);
    const method = input.method ?? 'MANUAL';

    const existing = await this.prisma.attendanceRecord.findFirst({
      where: { tenantId, eventId: event.id, memberId: member.id },
      include: { member: { select: { memberNumber: true, fullName: true } } }
    });
    if (existing) return existing;

    const record = await this.prisma.attendanceRecord.create({
      data: {
        tenantId,
        eventId: event.id,
        memberId: member.id,
        method
      },
      include: { member: { select: { memberNumber: true, fullName: true } } }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'attendance.check-in',
        entity: 'AttendanceRecord',
        entityId: record.id,
        metadata: { eventId: event.id, memberId: member.id, method }
      }
    });

    return record;
  }

  async bulkCheckIn(tenantId: string, actorId: string, input: BulkCheckInDto) {
    const event = await this.findEvent(tenantId, input.eventId);
    const method = input.method ?? 'MANUAL';

    const uniqueIds = [...new Set(input.memberIds)];

    const members = await this.prisma.member.findMany({
      where: { tenantId, id: { in: uniqueIds } },
      select: { id: true }
    });
    const validIds = members.map((member) => member.id);

    const alreadyRecorded = await this.prisma.attendanceRecord.findMany({
      where: { tenantId, eventId: event.id, memberId: { in: validIds } },
      select: { memberId: true }
    });
    const recordedSet = new Set(alreadyRecorded.map((record) => record.memberId));

    const toRecord = validIds.filter((id) => !recordedSet.has(id));

    if (toRecord.length > 0) {
      await this.prisma.attendanceRecord.createMany({
        data: toRecord.map((memberId) => ({
          tenantId,
          eventId: event.id,
          memberId,
          method
        }))
      });
    }

    const recorded = toRecord.length;
    const skipped = uniqueIds.length - recorded;

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'attendance.bulk',
        entity: 'Event',
        entityId: event.id,
        metadata: { eventId: event.id, method, recorded, skipped }
      }
    });

    return { recorded, skipped };
  }

  async listEventRecords(tenantId: string, eventId: string) {
    const event = await this.findEvent(tenantId, eventId);
    return this.prisma.attendanceRecord.findMany({
      where: { tenantId, eventId: event.id },
      include: { member: { select: { id: true, memberNumber: true, fullName: true } } },
      orderBy: { checkedAt: 'desc' }
    });
  }

  async report(tenantId: string, eventId?: string, departmentId?: string, from?: string, to?: string) {
    const checkedAt =
      from || to
        ? {
            gte: from ? new Date(from) : undefined,
            lte: to ? new Date(to) : undefined
          }
        : undefined;

    const where = {
      tenantId,
      eventId: eventId ?? undefined,
      checkedAt,
      event: departmentId ? { departmentId } : undefined
    };

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      select: {
        memberId: true,
        event: {
          select: {
            type: true,
            department: { select: { name: true } }
          }
        }
      }
    });

    const total = records.length;
    const uniqueMembers = new Set(records.filter((r) => r.memberId).map((r) => r.memberId)).size;

    const byEventType: Record<string, number> = {};
    const byDepartment: Record<string, number> = {};
    for (const record of records) {
      const type = record.event.type;
      byEventType[type] = (byEventType[type] ?? 0) + 1;

      const department = record.event.department?.name ?? 'Unassigned';
      byDepartment[department] = (byDepartment[department] ?? 0) + 1;
    }

    return {
      total,
      uniqueMembers,
      byEventType: Object.entries(byEventType).map(([type, count]) => ({ type, count })),
      byDepartment: Object.entries(byDepartment).map(([department, count]) => ({ department, count }))
    };
  }

  async summary(tenantId: string) {
    const records = await this.prisma.attendanceRecord.findMany({
      where: { tenantId },
      select: { memberId: true }
    });
    const totalRecords = records.length;
    const uniqueMembers = new Set(records.filter((r) => r.memberId).map((r) => r.memberId)).size;

    const recentEvents = await this.prisma.event.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        type: true,
        startsAt: true,
        _count: { select: { attendance: true } }
      },
      orderBy: { startsAt: 'desc' },
      take: 6
    });

    return {
      totalRecords,
      uniqueMembers,
      recentEvents: recentEvents.map((event) => ({
        id: event.id,
        name: event.name,
        type: event.type,
        startsAt: event.startsAt,
        attendance: event._count.attendance
      }))
    };
  }

  private async findEvent(tenantId: string, eventId: string) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, tenantId }
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  private async findMember(tenantId: string, memberId: string) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId }
    });
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }
}
