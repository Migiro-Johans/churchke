import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentStatus, RequestStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { CreatePastoralRequestDto, UpdatePastoralRequestDto } from './dto';

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly sms: SmsService
  ) {}

  // Funds a member can give to (read-only; the staff /giving/funds route is
  // role-gated, so the portal exposes its own member-accessible list).
  async listFunds(tenantId: string) {
    return this.prisma.fund.findMany({
      where: { tenantId },
      select: { id: true, code: true, name: true, restricted: true },
      orderBy: { name: 'asc' }
    });
  }

  private async resolveMemberId(tenantId: string, userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { memberId: true, tenantId: true }
    });
    if (!user || user.tenantId !== tenantId || !user.memberId) {
      throw new ForbiddenException('No member profile linked to this account');
    }
    return user.memberId;
  }

  async me(tenantId: string, userId: string) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId },
      select: {
        id: true,
        memberNumber: true,
        fullName: true,
        gender: true,
        phone: true,
        email: true,
        occupation: true,
        address: true,
        status: true,
        orgUnit: { select: { id: true, code: true, name: true, level: true } }
      }
    });
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  async listContributions(tenantId: string, userId: string, take = 20) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    return this.prisma.contribution.findMany({
      where: { tenantId, memberId },
      select: {
        id: true,
        amount: true,
        channel: true,
        status: true,
        receiptNumber: true,
        contributionAt: true,
        fund: { select: { code: true, name: true } }
      },
      orderBy: { contributionAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });
  }

  async listPledges(tenantId: string, userId: string) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    return this.prisma.pledge.findMany({
      where: { tenantId, memberId },
      select: {
        id: true,
        amount: true,
        fulfilled: true,
        dueDate: true,
        project: { select: { id: true, name: true } }
      },
      orderBy: { dueDate: 'asc' }
    });
  }

  async sendReceipt(tenantId: string, userId: string, contributionId: string) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    const contribution = await this.prisma.contribution.findFirst({
      where: { id: contributionId, tenantId, memberId },
      include: {
        fund: { select: { name: true } },
        member: { select: { fullName: true, email: true, phone: true } }
      }
    });
    if (!contribution) throw new NotFoundException('Contribution not found');
    if (contribution.status !== PaymentStatus.RECEIPTED || !contribution.receiptNumber) {
      throw new NotFoundException('Contribution has no receipt yet');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true }
    });
    const churchName = tenant?.name ?? 'Church';
    const receiptNumber = contribution.receiptNumber;
    const amount = contribution.amount.toString();
    const date = contribution.contributionAt.toISOString().slice(0, 10);
    const fundName = contribution.fund.name;

    const subject = `Receipt ${receiptNumber} — ${churchName}`;
    const html =
      `<h2>${churchName}</h2>` +
      `<p>Receipt No: <strong>${receiptNumber}</strong></p>` +
      `<p>Fund: ${fundName}</p>` +
      `<p>Amount: ${amount}</p>` +
      `<p>Date: ${date}</p>` +
      `<p>Thank you, ${contribution.member?.fullName ?? 'Member'}.</p>`;
    const message =
      `${churchName} receipt ${receiptNumber}: ${fundName} ${amount} on ${date}. Thank you.`;

    let emailed = false;
    let smsed = false;

    if (contribution.member?.email) {
      await this.email.send({ to: contribution.member.email, subject, html });
      emailed = true;
    }
    if (contribution.member?.phone) {
      await this.sms.send({ to: contribution.member.phone, message });
      smsed = true;
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId: userId,
        action: 'portal.receipt.send',
        entity: 'Contribution',
        entityId: contribution.id,
        metadata: { receiptNumber, emailed, smsed }
      }
    });

    return { emailed, smsed, receiptNumber };
  }

  async createRequest(tenantId: string, userId: string, input: CreatePastoralRequestDto) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    return this.prisma.pastoralRequest.create({
      data: {
        tenantId,
        memberId,
        type: input.type,
        status: RequestStatus.REQUESTED,
        subject: input.subject,
        details: input.details,
        preferredDate: input.preferredDate ? new Date(input.preferredDate) : undefined
      }
    });
  }

  async listMyRequests(tenantId: string, userId: string) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    return this.prisma.pastoralRequest.findMany({
      where: { tenantId, memberId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async listManagedRequests(tenantId: string, take = 50) {
    return this.prisma.pastoralRequest.findMany({
      where: { tenantId },
      include: {
        member: { select: { memberNumber: true, fullName: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });
  }

  async updateRequest(tenantId: string, actorId: string, requestId: string, input: UpdatePastoralRequestDto) {
    const request = await this.prisma.pastoralRequest.findFirst({
      where: { id: requestId, tenantId }
    });
    if (!request) throw new NotFoundException('Pastoral request not found');

    const updated = await this.prisma.pastoralRequest.update({
      where: { id: request.id },
      data: {
        status: input.status,
        assignedToUserId: input.assignedToUserId,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
        resolutionNote: input.resolutionNote
      },
      include: {
        member: { select: { memberNumber: true, fullName: true } }
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'portal.request.update',
        entity: 'PastoralRequest',
        entityId: request.id,
        metadata: {
          status: input.status ?? null,
          assignedToUserId: input.assignedToUserId ?? null,
          scheduledAt: input.scheduledAt ?? null,
          resolutionNote: input.resolutionNote ?? null
        }
      }
    });

    return updated;
  }
}
