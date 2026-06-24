import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AddGroupMemberDto, CreateGroupDto, UpdateGroupDto } from './dto';

type Actor = {
  actorId: string;
  tenantId: string;
  roles: string[];
};

@Injectable()
export class GroupsService {
  constructor(private readonly prisma: PrismaService) {}

  async listGroups(tenantId: string) {
    const groups = await this.prisma.group.findMany({
      where: { tenantId },
      include: {
        orgUnit: { select: { name: true } },
        _count: { select: { members: true } }
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }]
    });

    const leaderIds = Array.from(
      new Set(groups.map((group) => group.leaderId).filter((id): id is string => Boolean(id)))
    );
    const leaders = leaderIds.length
      ? await this.prisma.member.findMany({
          where: { tenantId, id: { in: leaderIds } },
          select: { id: true, fullName: true }
        })
      : [];
    const leaderNames = new Map(leaders.map((leader) => [leader.id, leader.fullName]));

    return groups.map((group) => ({
      id: group.id,
      name: group.name,
      type: group.type,
      description: group.description,
      meetingDay: group.meetingDay,
      meetingTime: group.meetingTime,
      location: group.location,
      capacity: group.capacity,
      isActive: group.isActive,
      leaderId: group.leaderId,
      leaderName: group.leaderId ? leaderNames.get(group.leaderId) ?? null : null,
      orgUnitName: group.orgUnit.name,
      memberCount: group._count.members
    }));
  }

  async createGroup(actor: Actor, input: CreateGroupDto) {
    const orgUnit = await this.prisma.orgUnit.findFirst({
      where: { tenantId: actor.tenantId, id: input.orgUnitId },
      select: { id: true }
    });
    if (!orgUnit) throw new BadRequestException('Org unit does not belong to this tenant');

    if (input.leaderId) await this.assertMemberInTenant(actor.tenantId, input.leaderId);

    const group = await this.prisma.group.create({
      data: {
        tenantId: actor.tenantId,
        orgUnitId: input.orgUnitId,
        name: input.name,
        type: input.type ?? 'SMALL_GROUP',
        description: input.description,
        leaderId: input.leaderId,
        meetingDay: input.meetingDay,
        meetingTime: input.meetingTime,
        location: input.location,
        capacity: input.capacity
      }
    });

    // A named leader is automatically enrolled as a LEADER member of the group.
    if (input.leaderId) {
      await this.prisma.groupMember.create({
        data: { groupId: group.id, memberId: input.leaderId, role: 'LEADER' }
      });
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        action: 'groups.create',
        entity: 'Group',
        entityId: group.id,
        metadata: { name: group.name, type: group.type }
      }
    });

    return group;
  }

  async updateGroup(actor: Actor, groupId: string, input: UpdateGroupDto) {
    await this.findGroup(actor.tenantId, groupId);
    if (input.leaderId) await this.assertMemberInTenant(actor.tenantId, input.leaderId);

    return this.prisma.group.update({
      where: { id: groupId },
      data: {
        name: input.name,
        type: input.type,
        description: input.description,
        leaderId: input.leaderId,
        meetingDay: input.meetingDay,
        meetingTime: input.meetingTime,
        location: input.location,
        capacity: input.capacity,
        isActive: input.isActive
      }
    });
  }

  async deleteGroup(actor: Actor, groupId: string) {
    await this.findGroup(actor.tenantId, groupId);
    await this.prisma.$transaction([
      this.prisma.groupMember.deleteMany({ where: { groupId } }),
      this.prisma.group.delete({ where: { id: groupId } })
    ]);
    await this.prisma.auditLog.create({
      data: {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        action: 'groups.delete',
        entity: 'Group',
        entityId: groupId,
        metadata: {}
      }
    });
    return { id: groupId, deleted: true };
  }

  async listMembers(tenantId: string, groupId: string) {
    await this.findGroup(tenantId, groupId);
    const members = await this.prisma.groupMember.findMany({
      where: { groupId },
      include: { member: { select: { id: true, fullName: true, memberNumber: true, phone: true } } },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }]
    });
    return members.map((entry) => ({
      memberId: entry.memberId,
      fullName: entry.member.fullName,
      memberNumber: entry.member.memberNumber,
      phone: entry.member.phone,
      role: entry.role,
      joinedAt: entry.joinedAt
    }));
  }

  async addMember(actor: Actor, groupId: string, input: AddGroupMemberDto) {
    const group = await this.findGroup(actor.tenantId, groupId);
    await this.assertMemberInTenant(actor.tenantId, input.memberId);

    if (group.capacity) {
      const current = await this.prisma.groupMember.count({ where: { groupId } });
      const alreadyIn = await this.prisma.groupMember.findUnique({
        where: { groupId_memberId: { groupId, memberId: input.memberId } }
      });
      if (!alreadyIn && current >= group.capacity) {
        throw new BadRequestException('Group is at capacity');
      }
    }

    return this.prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId, memberId: input.memberId } },
      update: { role: input.role ?? 'MEMBER' },
      create: { groupId, memberId: input.memberId, role: input.role ?? 'MEMBER' }
    });
  }

  async removeMember(actor: Actor, groupId: string, memberId: string) {
    await this.findGroup(actor.tenantId, groupId);
    await this.prisma.groupMember.deleteMany({ where: { groupId, memberId } });
    return { groupId, memberId, removed: true };
  }

  private async findGroup(tenantId: string, groupId: string) {
    const group = await this.prisma.group.findFirst({ where: { id: groupId, tenantId } });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  private async assertMemberInTenant(tenantId: string, memberId: string) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: { id: true }
    });
    if (!member) throw new BadRequestException('Member does not belong to this tenant');
  }
}
