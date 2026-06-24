import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ContributionChannel, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { PaymentService } from '../integrations/payment.service';
import { CreateRecurringGiftDto, GiveOnceDto, UpdateRecurringGiftDto } from './dto';

@Injectable()
export class RecurringGivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentService
  ) {}

  // ---- Member self-service ----

  async listForMember(tenantId: string, userId: string) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    const gifts = await this.prisma.recurringGift.findMany({
      where: { tenantId, memberId, status: { not: 'CANCELLED' } },
      include: { fund: { select: { name: true } } },
      orderBy: { createdAt: 'desc' }
    });
    return gifts.map((gift) => this.serialize(gift));
  }

  async createForMember(tenantId: string, userId: string, input: CreateRecurringGiftDto) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    await this.assertFund(tenantId, input.fundId);

    const start = input.startDate ? new Date(input.startDate) : new Date();
    const gift = await this.prisma.recurringGift.create({
      data: {
        tenantId,
        memberId,
        fundId: input.fundId,
        amount: new Prisma.Decimal(input.amount),
        channel: input.channel ?? ContributionChannel.ONLINE,
        frequency: input.frequency,
        startDate: start,
        nextRunDate: start
      },
      include: { fund: { select: { name: true } } }
    });
    return this.serialize(gift);
  }

  async updateForMember(tenantId: string, userId: string, recurringId: string, input: UpdateRecurringGiftDto) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    const gift = await this.prisma.recurringGift.findFirst({ where: { id: recurringId, tenantId, memberId } });
    if (!gift) throw new NotFoundException('Recurring gift not found');

    const updated = await this.prisma.recurringGift.update({
      where: { id: recurringId },
      data: { status: input.status },
      include: { fund: { select: { name: true } } }
    });
    return this.serialize(updated);
  }

  /** One-time online gift: charge the gateway, then record a contribution. */
  async giveOnce(tenantId: string, userId: string, input: GiveOnceDto) {
    const memberId = await this.resolveMemberId(tenantId, userId);
    await this.assertFund(tenantId, input.fundId);
    const channel = input.channel ?? ContributionChannel.ONLINE;

    const charge = await this.payments.charge({
      amount: input.amount,
      channel,
      reference: `give-${memberId}`,
      memberId
    });
    if (!charge.success) throw new BadRequestException('Payment was declined');

    const contribution = await this.prisma.contribution.create({
      data: {
        tenantId,
        memberId,
        fundId: input.fundId,
        amount: new Prisma.Decimal(input.amount),
        channel,
        externalRef: charge.providerRef
      },
      include: { fund: { select: { name: true } } }
    });
    return { id: contribution.id, amount: contribution.amount, fund: contribution.fund.name, providerRef: charge.providerRef };
  }

  // ---- Staff / processing ----

  async listAll(tenantId: string) {
    const gifts = await this.prisma.recurringGift.findMany({
      where: { tenantId },
      include: { fund: { select: { name: true } }, member: { select: { fullName: true, memberNumber: true } } },
      orderBy: [{ status: 'asc' }, { nextRunDate: 'asc' }]
    });
    return gifts.map((gift) => ({
      ...this.serialize(gift),
      memberName: gift.member.fullName,
      memberNumber: gift.member.memberNumber
    }));
  }

  /**
   * Charge and record a contribution for every ACTIVE gift that is due, then
   * advance its schedule. Intended to be triggered by a daily cron (or the
   * admin "Run due" button). Each gift is processed independently so one
   * failure doesn't abort the batch.
   */
  async processDue(tenantId: string, now = new Date()) {
    const due = await this.prisma.recurringGift.findMany({
      where: { tenantId, status: 'ACTIVE', nextRunDate: { lte: now } }
    });

    let processed = 0;
    const failures: string[] = [];
    for (const gift of due) {
      try {
        const charge = await this.payments.charge({
          amount: Number(gift.amount),
          channel: gift.channel,
          reference: `recurring-${gift.id}`,
          memberId: gift.memberId
        });
        if (!charge.success) {
          failures.push(gift.id);
          continue;
        }
        await this.prisma.$transaction([
          this.prisma.contribution.create({
            data: {
              tenantId,
              memberId: gift.memberId,
              fundId: gift.fundId,
              amount: gift.amount,
              channel: gift.channel,
              externalRef: charge.providerRef,
              recurringGiftId: gift.id
            }
          }),
          this.prisma.recurringGift.update({
            where: { id: gift.id },
            data: { lastRunAt: now, nextRunDate: this.advance(gift.nextRunDate, gift.frequency) }
          })
        ]);
        processed += 1;
      } catch {
        failures.push(gift.id);
      }
    }
    return { due: due.length, processed, failed: failures.length };
  }

  // ---- helpers ----

  private serialize(gift: { id: string; amount: Prisma.Decimal; channel: string; frequency: string; status: string; nextRunDate: Date; lastRunAt: Date | null; fund: { name: string } }) {
    return {
      id: gift.id,
      amount: gift.amount,
      channel: gift.channel,
      frequency: gift.frequency,
      status: gift.status,
      nextRunDate: gift.nextRunDate,
      lastRunAt: gift.lastRunAt,
      fund: gift.fund.name
    };
  }

  private advance(from: Date, frequency: string): Date {
    const next = new Date(from);
    switch (frequency) {
      case 'WEEKLY':
        next.setDate(next.getDate() + 7);
        break;
      case 'FORTNIGHTLY':
        next.setDate(next.getDate() + 14);
        break;
      case 'MONTHLY':
        next.setMonth(next.getMonth() + 1);
        break;
      case 'QUARTERLY':
        next.setMonth(next.getMonth() + 3);
        break;
      case 'ANNUALLY':
        next.setFullYear(next.getFullYear() + 1);
        break;
      default:
        next.setMonth(next.getMonth() + 1);
    }
    return next;
  }

  private async assertFund(tenantId: string, fundId: string) {
    const fund = await this.prisma.fund.findFirst({ where: { id: fundId, tenantId }, select: { id: true } });
    if (!fund) throw new BadRequestException('Fund does not belong to this tenant');
  }

  private async resolveMemberId(tenantId: string, userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { memberId: true, tenantId: true } });
    if (!user || user.tenantId !== tenantId || !user.memberId) {
      throw new ForbiddenException('No member profile linked to this account');
    }
    return user.memberId;
  }
}
