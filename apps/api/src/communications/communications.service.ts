import { BadRequestException, Injectable } from '@nestjs/common';
import { CommunicationChannel, DeliveryStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { WhatsAppService } from '../integrations/whatsapp.service';
import { BroadcastDto } from './dto';

@Injectable()
export class CommunicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly sms: SmsService,
    private readonly whatsapp: WhatsAppService
  ) {}

  async listSegments(tenantId: string) {
    const [allMembers, byStatus, departments] = await Promise.all([
      this.prisma.member.count({ where: { tenantId } }),
      this.prisma.member.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: { _all: true }
      }),
      this.prisma.department.findMany({
        where: { tenantId },
        select: {
          id: true,
          name: true,
          _count: { select: { members: true } }
        },
        orderBy: { name: 'asc' }
      })
    ]);

    return {
      allMembers,
      byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
      departments: departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
        memberCount: dept._count.members
      }))
    };
  }

  async listCommunications(tenantId: string, take = 20) {
    const communications = await this.prisma.communication.findMany({
      where: { tenantId },
      select: {
        id: true,
        channel: true,
        subject: true,
        segment: true,
        targetDepartmentId: true,
        status: true,
        sentAt: true,
        createdAt: true,
        _count: { select: { deliveries: true } },
        deliveries: { where: { status: DeliveryStatus.SENT }, select: { id: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });

    return communications.map((communication) => ({
      id: communication.id,
      channel: communication.channel,
      subject: communication.subject,
      segment: communication.segment,
      targetDepartmentId: communication.targetDepartmentId,
      status: communication.status,
      sentAt: communication.sentAt,
      createdAt: communication.createdAt,
      sent: communication.deliveries.length,
      total: communication._count.deliveries
    }));
  }

  async broadcast(tenantId: string, actorId: string, input: BroadcastDto) {
    const { members, targetDepartmentId } = await this.resolveRecipients(tenantId, input.segment);

    const resolved = members
      .map((member) => ({ member, address: this.recipientAddress(input.channel, member) }))
      .filter((entry): entry is { member: (typeof members)[number]; address: string } => Boolean(entry.address));

    const skipped = members.length - resolved.length;

    const communication = await this.prisma.communication.create({
      data: {
        tenantId,
        channel: input.channel,
        subject: input.subject,
        body: input.body,
        segment: input.segment,
        targetDepartmentId,
        createdById: actorId,
        status: DeliveryStatus.SENT,
        sentAt: new Date()
      }
    });

    let delivered = 0;
    for (const entry of resolved) {
      const result = await this.dispatch(input, entry.address);
      const providerRef = (result as { providerMessageId?: string }).providerMessageId;
      await this.prisma.communicationDelivery.create({
        data: {
          communicationId: communication.id,
          recipient: entry.address,
          status: DeliveryStatus.SENT,
          providerRef,
          deliveredAt: new Date()
        }
      });
      delivered += 1;
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'communications.broadcast',
        entity: 'Communication',
        entityId: communication.id,
        metadata: {
          channel: input.channel,
          segment: input.segment,
          recipients: resolved.length,
          delivered,
          skipped
        }
      }
    });

    return {
      communicationId: communication.id,
      recipients: resolved.length,
      delivered,
      skipped
    };
  }

  private async resolveRecipients(tenantId: string, segment: string) {
    if (segment === 'ALL') {
      const members = await this.prisma.member.findMany({
        where: { tenantId },
        select: { id: true, email: true, phone: true }
      });
      return { members, targetDepartmentId: undefined as string | undefined };
    }

    if (segment.startsWith('STATUS:')) {
      const status = segment.slice('STATUS:'.length);
      // Validate against the tenant's configured statuses (denomination-agnostic).
      const known = await this.prisma.memberStatusDefinition.findUnique({
        where: { tenantId_key: { tenantId, key: status } }
      });
      if (!known) {
        throw new BadRequestException('Unknown member status in segment');
      }
      const members = await this.prisma.member.findMany({
        where: { tenantId, status },
        select: { id: true, email: true, phone: true }
      });
      return { members, targetDepartmentId: undefined as string | undefined };
    }

    if (segment.startsWith('DEPT:')) {
      const departmentId = segment.slice('DEPT:'.length);
      const department = await this.prisma.department.findFirst({
        where: { id: departmentId, tenantId },
        select: { id: true }
      });
      if (!department) throw new BadRequestException('Department not found');
      const memberships = await this.prisma.departmentMember.findMany({
        where: { departmentId: department.id, member: { tenantId } },
        select: { member: { select: { id: true, email: true, phone: true } } }
      });
      return {
        members: memberships.map((membership) => membership.member),
        targetDepartmentId: department.id as string | undefined
      };
    }

    throw new BadRequestException('Invalid segment');
  }

  private recipientAddress(
    channel: CommunicationChannel,
    member: { id: string; email: string | null; phone: string | null }
  ): string | null {
    switch (channel) {
      case CommunicationChannel.EMAIL:
        return member.email ?? null;
      case CommunicationChannel.SMS:
      case CommunicationChannel.WHATSAPP:
        return member.phone ?? null;
      case CommunicationChannel.PUSH:
        return member.id;
      default:
        return null;
    }
  }

  private dispatch(input: BroadcastDto, address: string) {
    switch (input.channel) {
      case CommunicationChannel.EMAIL:
        return this.email.send({ to: address, subject: input.subject ?? '', html: input.body });
      case CommunicationChannel.SMS:
        return this.sms.send({ to: address, message: input.body });
      case CommunicationChannel.WHATSAPP:
        return this.whatsapp.sendTemplate({ to: address, template: input.body, variables: {} });
      case CommunicationChannel.PUSH:
      default:
        return Promise.resolve({ channel: 'push', providerMessageId: `push_${Date.now()}`, status: 'accepted' });
    }
  }
}
