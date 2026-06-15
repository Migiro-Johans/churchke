import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountType, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { ReconcileContributionDto, RecordContributionDto } from './dto';

@Injectable()
export class GivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly sms: SmsService
  ) {}

  async listFunds(tenantId: string) {
    return this.prisma.fund.findMany({
      where: { tenantId },
      select: {
        id: true,
        code: true,
        name: true,
        restricted: true
      },
      orderBy: { name: 'asc' }
    });
  }

  async listContributions(tenantId: string, take = 20) {
    return this.prisma.contribution.findMany({
      where: { tenantId },
      include: {
        fund: { select: { code: true, name: true, restricted: true } },
        member: { select: { memberNumber: true, fullName: true } }
      },
      orderBy: { contributionAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });
  }

  async recordContribution(tenantId: string, input: RecordContributionDto) {
    const fund = await this.findFund(tenantId, input);
    const member = await this.findMember(tenantId, input);

    const include = {
      fund: { select: { code: true, name: true, restricted: true } },
      member: { select: { memberNumber: true, fullName: true } }
    };

    const data = {
      tenantId,
      memberId: member?.id,
      fundId: fund.id,
      amount: input.amount,
      channel: input.channel,
      externalRef: input.externalRef,
      contributionAt: input.contributionAt ? new Date(input.contributionAt) : undefined
    };

    // Idempotency: retried webhooks may resend the same externalRef. The unique
    // constraint @@unique([tenantId, externalRef]) lets us upsert so a duplicate
    // externalRef returns the existing contribution instead of inserting twice.
    if (input.externalRef) {
      return this.prisma.contribution.upsert({
        where: { tenantId_externalRef: { tenantId, externalRef: input.externalRef } },
        create: data,
        update: {},
        include
      });
    }

    return this.prisma.contribution.create({
      data,
      include
    });
  }

  async reconcileContribution(tenantId: string, contributionId: string, actorId: string, input: ReconcileContributionDto) {
    const contribution = await this.prisma.contribution.findFirst({
      where: { id: contributionId, tenantId },
      include: { fund: true }
    });
    if (!contribution) throw new NotFoundException('Contribution not found');
    if (contribution.status === PaymentStatus.RECEIPTED) {
      throw new BadRequestException('Contribution has already been receipted');
    }

    const accounts = await this.prisma.account.findMany({
      where: { tenantId, id: { in: [input.assetAccountId, input.revenueAccountId] } }
    });
    const assetAccount = accounts.find((account) => account.id === input.assetAccountId);
    const revenueAccount = accounts.find((account) => account.id === input.revenueAccountId);
    if (!assetAccount || assetAccount.type !== AccountType.ASSET) {
      throw new BadRequestException('Asset account must belong to the tenant and have ASSET type');
    }
    if (!revenueAccount || revenueAccount.type !== AccountType.REVENUE) {
      throw new BadRequestException('Revenue account must belong to the tenant and have REVENUE type');
    }

    const receiptNumber = input.receiptNumber ?? this.generateReceiptNumber(contribution.id);

    return this.prisma.$transaction(async (tx) => {
      const receipted = await tx.contribution.update({
        where: { id: contribution.id },
        data: {
          status: PaymentStatus.RECEIPTED,
          receiptNumber
        },
        include: {
          fund: { select: { code: true, name: true, restricted: true } },
          member: { select: { memberNumber: true, fullName: true } }
        }
      });

      const journalEntry = await tx.journalEntry.create({
        data: {
          tenantId,
          description: `Receipt ${receiptNumber} for ${contribution.fund.name}`,
          source: 'GIVING',
          postedById: actorId,
          lines: {
            create: [
              {
                accountId: assetAccount.id,
                fundId: contribution.fundId,
                debit: contribution.amount,
                credit: 0,
                memo: receiptNumber
              },
              {
                accountId: revenueAccount.id,
                fundId: contribution.fundId,
                debit: 0,
                credit: contribution.amount,
                memo: receiptNumber
              }
            ]
          }
        },
        include: { lines: true }
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId,
          action: 'giving.reconcile',
          entity: 'Contribution',
          entityId: contribution.id,
          metadata: {
            receiptNumber,
            journalEntryId: journalEntry.id,
            amount: contribution.amount.toString()
          }
        }
      });

      return { contribution: receipted, journalEntry };
    });
  }

  async sendReceipt(tenantId: string, contributionId: string, actorId: string) {
    const contribution = await this.prisma.contribution.findFirst({
      where: { id: contributionId, tenantId },
      include: {
        fund: { select: { code: true, name: true } },
        member: { select: { fullName: true, email: true, phone: true } }
      }
    });
    if (!contribution) throw new NotFoundException('Contribution not found');
    if (contribution.status !== PaymentStatus.RECEIPTED) {
      throw new BadRequestException('Only receipted contributions can have their receipt sent');
    }

    const memberName = contribution.member?.fullName ?? 'Member';
    const amount = contribution.amount.toString();
    const subject = `Receipt ${contribution.receiptNumber} - ${contribution.fund.name}`;
    const message = `Dear ${memberName}, we acknowledge your contribution of ${amount} to ${contribution.fund.name}. Receipt: ${contribution.receiptNumber}. Thank you.`;

    const deliveries: Array<{ channel: string; providerMessageId: string; status: string }> = [];

    if (contribution.member?.email) {
      const sent = await this.email.send({
        to: contribution.member.email,
        subject,
        html: `<p>${message}</p>`
      });
      deliveries.push({ channel: sent.channel, providerMessageId: sent.providerMessageId, status: sent.status });
    }

    if (contribution.member?.phone) {
      const sent = await this.sms.send({ to: contribution.member.phone, message });
      deliveries.push({ channel: sent.channel, providerMessageId: sent.providerMessageId, status: sent.status });
    }

    if (deliveries.length === 0) {
      throw new BadRequestException('Member has no email or phone on file to send the receipt to');
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'giving.receipt.send',
        entity: 'Contribution',
        entityId: contribution.id,
        metadata: {
          receiptNumber: contribution.receiptNumber,
          channels: deliveries.map((delivery) => delivery.channel)
        }
      }
    });

    return {
      contributionId: contribution.id,
      receiptNumber: contribution.receiptNumber,
      deliveries
    };
  }

  private async findFund(tenantId: string, input: RecordContributionDto) {
    if (!input.fundId && !input.fundCode) {
      throw new BadRequestException('Either fundId or fundCode is required');
    }

    const fund = await this.prisma.fund.findFirst({
      where: {
        tenantId,
        OR: [
          input.fundId ? { id: input.fundId } : undefined,
          input.fundCode ? { code: input.fundCode } : undefined
        ].filter(Boolean) as Array<{ id: string } | { code: string }>
      }
    });
    if (!fund) throw new NotFoundException('Fund not found');
    return fund;
  }

  private async findMember(tenantId: string, input: RecordContributionDto) {
    if (!input.memberId && !input.memberNumber) return null;

    const member = await this.prisma.member.findFirst({
      where: {
        tenantId,
        OR: [
          input.memberId ? { id: input.memberId } : undefined,
          input.memberNumber ? { memberNumber: input.memberNumber } : undefined
        ].filter(Boolean) as Array<{ id: string } | { memberNumber: string }>
      }
    });
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  private generateReceiptNumber(contributionId: string) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `R-${date}-${contributionId.slice(-6).toUpperCase()}`;
  }
}
