import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class ErpService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(tenantId: string) {
    const monthStart = new Date();
    monthStart.setMonth(monthStart.getMonth() - 5);
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [members, contributions, projects, projectRows, attendance, pledges, recentContributions, givingByFund, givingByChannel, monthlyContributions, pendingContributions, auditLogs] = await Promise.all([
      this.prisma.member.count({ where: { tenantId, status: 'ACTIVE' } }),
      this.prisma.contribution.aggregate({ where: { tenantId }, _sum: { amount: true } }),
      this.prisma.project.count({ where: { tenantId, status: { in: ['ACTIVE', 'PLANNED'] } } }),
      this.prisma.project.findMany({
        where: { tenantId },
        orderBy: [{ status: 'asc' }, { progressPct: 'desc' }],
        take: 4
      }),
      this.prisma.attendanceRecord.count({ where: { tenantId } }),
      this.prisma.pledge.aggregate({ where: { tenantId }, _sum: { amount: true } }),
      this.prisma.contribution.findMany({
        where: { tenantId },
        include: {
          fund: { select: { code: true, name: true } },
          member: { select: { memberNumber: true, fullName: true } }
        },
        orderBy: { contributionAt: 'desc' },
        take: 8
      }),
      this.prisma.contribution.groupBy({
        by: ['fundId'],
        where: { tenantId },
        _sum: { amount: true }
      }),
      this.prisma.contribution.groupBy({
        by: ['channel'],
        where: { tenantId },
        _sum: { amount: true },
        _count: { _all: true }
      }),
      this.prisma.contribution.findMany({
        where: { tenantId, contributionAt: { gte: monthStart } },
        select: { amount: true, contributionAt: true }
      }),
      this.prisma.contribution.count({ where: { tenantId, status: { in: ['PENDING', 'RECONCILED'] } } }),
      this.prisma.auditLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 6
      })
    ]);
    const funds = await this.prisma.fund.findMany({
      where: { tenantId, id: { in: givingByFund.map((fund) => fund.fundId) } },
      select: { id: true, name: true }
    });
    const fundNames = new Map(funds.map((fund) => [fund.id, fund.name]));

    const monthBuckets = this.buildMonthlyGiving(monthlyContributions);

    return {
      members,
      contributions: Number(contributions._sum.amount ?? 0),
      projects,
      attendance,
      attendanceRate: members > 0 ? Math.min(Math.round((attendance / members) * 100), 100) : 0,
      projectPledges: Number(pledges._sum.amount ?? 0),
      pendingContributions,
      givingTrend: monthBuckets,
      givingByFund: givingByFund.map((fund) => ({
        type: fundNames.get(fund.fundId) ?? 'Unknown Fund',
        value: Number(fund._sum.amount ?? 0)
      })),
      givingByChannel: givingByChannel.map((channel) => ({
        type: channel.channel,
        value: Number(channel._sum.amount ?? 0),
        count: channel._count._all
      })),
      projectsSummary: projectRows.map((project) => ({
        id: project.id,
        name: project.name,
        category: project.category,
        budget: Number(project.budget),
        raised: Number(project.raised),
        spent: Number(project.spent),
        progressPct: project.progressPct,
        status: project.status
      })),
      recentActivity: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        createdAt: log.createdAt,
        metadata: log.metadata
      })),
      recentContributions: recentContributions.map((contribution) => ({
        id: contribution.id,
        fund: contribution.fund.name,
        member: contribution.member?.fullName ?? 'Anonymous',
        memberNumber: contribution.member?.memberNumber,
        amount: Number(contribution.amount),
        channel: contribution.channel,
        status: contribution.status,
        receiptNumber: contribution.receiptNumber,
        contributionAt: contribution.contributionAt
      }))
    };
  }

  private buildMonthlyGiving(contributions: Array<{ amount: unknown; contributionAt: Date }>) {
    const formatter = new Intl.DateTimeFormat('en', { month: 'short' });
    const buckets = new Map<string, { month: string; value: number }>();
    const cursor = new Date();
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);

    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(cursor);
      date.setMonth(cursor.getMonth() - i);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      buckets.set(key, { month: formatter.format(date), value: 0 });
    }

    for (const contribution of contributions) {
      const key = `${contribution.contributionAt.getFullYear()}-${contribution.contributionAt.getMonth()}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.value += Number(contribution.amount ?? 0);
    }

    return Array.from(buckets.values()).map((bucket) => ({
      ...bucket,
      value: Math.round(bucket.value)
    }));
  }

  modules() {
    return [
      'Membership Management',
      'Treasury & Giving Management',
      'Accounting Engine',
      'Project & Fundraising Management',
      'Communication Hub',
      'Attendance Management',
      'Department Management',
      'Event Management',
      'Member Portal',
      'Leadership Dashboards'
    ];
  }
}
