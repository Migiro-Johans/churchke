import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

export type JournalLineInput = {
  accountId: string;
  fundId?: string;
  departmentId?: string;
  debit: number | string;
  credit: number | string;
  memo?: string;
};

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}

  async listAccounts(tenantId: string) {
    return this.prisma.account.findMany({
      where: { tenantId, isActive: true },
      select: {
        id: true,
        code: true,
        name: true,
        type: true
      },
      orderBy: { code: 'asc' }
    });
  }

  async listJournalEntries(tenantId: string, take = 25) {
    return this.prisma.journalEntry.findMany({
      where: { tenantId },
      include: {
        lines: {
          include: {
            account: { select: { code: true, name: true, type: true } },
            fund: { select: { code: true, name: true } }
          }
        }
      },
      orderBy: { postedAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });
  }

  validateBalanced(lines: JournalLineInput[]) {
    if (lines.length < 2) {
      throw new BadRequestException('Journal entry must contain at least two balanced debit/credit lines');
    }

    let debit = new Prisma.Decimal(0);
    let credit = new Prisma.Decimal(0);
    for (const line of lines) {
      const lineDebit = new Prisma.Decimal(line.debit ?? 0);
      const lineCredit = new Prisma.Decimal(line.credit ?? 0);
      if (lineDebit.isNegative() || lineCredit.isNegative()) {
        throw new BadRequestException('Journal line debit/credit values must not be negative');
      }
      debit = debit.add(lineDebit);
      credit = credit.add(lineCredit);
    }

    if (!debit.equals(credit)) {
      throw new BadRequestException('Journal entry must contain at least two balanced debit/credit lines');
    }
  }

  async postJournalEntry(input: {
    tenantId: string;
    churchId?: string;
    description: string;
    source: string;
    postedById: string;
    lines: JournalLineInput[];
  }) {
    this.validateBalanced(input.lines);
    await this.validateTenantReferences(input.tenantId, input.churchId, input.lines);

    return this.prisma.journalEntry.create({
      data: {
        tenantId: input.tenantId,
        churchId: input.churchId,
        description: input.description,
        source: input.source,
        postedById: input.postedById,
        lines: {
          create: input.lines.map((line) => ({
            accountId: line.accountId,
            fundId: line.fundId,
            departmentId: line.departmentId,
            debit: new Prisma.Decimal(line.debit ?? 0),
            credit: new Prisma.Decimal(line.credit ?? 0),
            memo: line.memo
          }))
        }
      },
      include: { lines: true }
    });
  }

  async trialBalance(tenantId: string) {
    const accounts = await this.prisma.account.findMany({
      where: { tenantId },
      select: { id: true, code: true, name: true, type: true },
      orderBy: { code: 'asc' }
    });

    const grouped = await this.prisma.journalLine.groupBy({
      by: ['accountId'],
      where: { journalEntry: { tenantId } },
      _sum: { debit: true, credit: true }
    });
    const sumsByAccount = new Map(grouped.map((row) => [row.accountId, row._sum]));

    let totalDebit = new Prisma.Decimal(0);
    let totalCredit = new Prisma.Decimal(0);

    const rows = accounts.map((account) => {
      const sums = sumsByAccount.get(account.id);
      const debit = new Prisma.Decimal(sums?.debit ?? 0);
      const credit = new Prisma.Decimal(sums?.credit ?? 0);
      totalDebit = totalDebit.add(debit);
      totalCredit = totalCredit.add(credit);
      return {
        accountCode: account.code,
        accountName: account.name,
        type: account.type,
        debit: debit.toString(),
        credit: credit.toString(),
        balance: debit.sub(credit).toString()
      };
    });

    return {
      rows,
      totals: {
        debit: totalDebit.toString(),
        credit: totalCredit.toString(),
        balance: totalDebit.sub(totalCredit).toString()
      },
      generatedAt: new Date().toISOString()
    };
  }

  async budgetVsActual(tenantId: string, churchYear = 2026) {
    const grouped = await this.prisma.departmentActivity.groupBy({
      by: ['departmentId'],
      where: { tenantId, churchYear },
      _sum: { budgetedAmount: true, actualAmount: true }
    });

    const departments = await this.prisma.department.findMany({
      where: { tenantId, id: { in: grouped.map((row) => row.departmentId) } },
      select: { id: true, name: true }
    });
    const nameById = new Map(departments.map((department) => [department.id, department.name]));

    return grouped.map((row) => {
      const budgeted = new Prisma.Decimal(row._sum.budgetedAmount ?? 0);
      const actual = new Prisma.Decimal(row._sum.actualAmount ?? 0);
      return {
        departmentId: row.departmentId,
        departmentName: nameById.get(row.departmentId) ?? null,
        budgeted: budgeted.toString(),
        actual: actual.toString(),
        variance: budgeted.sub(actual).toString()
      };
    });
  }

  private async validateTenantReferences(tenantId: string, churchId: string | undefined, lines: JournalLineInput[]) {
    const accountIds = Array.from(new Set(lines.map((line) => line.accountId)));
    const fundIds = Array.from(new Set(lines.map((line) => line.fundId).filter((id): id is string => Boolean(id))));
    const departmentIds = Array.from(
      new Set(lines.map((line) => line.departmentId).filter((id): id is string => Boolean(id)))
    );

    const [accounts, funds, departments, church] = await Promise.all([
      accountIds.length
        ? this.prisma.account.findMany({ where: { tenantId, id: { in: accountIds } }, select: { id: true } })
        : Promise.resolve([] as Array<{ id: string }>),
      fundIds.length
        ? this.prisma.fund.findMany({ where: { tenantId, id: { in: fundIds } }, select: { id: true } })
        : Promise.resolve([] as Array<{ id: string }>),
      departmentIds.length
        ? this.prisma.department.findMany({ where: { tenantId, id: { in: departmentIds } }, select: { id: true } })
        : Promise.resolve([] as Array<{ id: string }>),
      churchId
        ? this.prisma.orgUnit.findFirst({ where: { tenantId, id: churchId }, select: { id: true } })
        : Promise.resolve(null)
    ]);

    const foundAccountIds = new Set(accounts.map((account) => account.id));
    if (accountIds.some((id) => !foundAccountIds.has(id))) {
      throw new BadRequestException('One or more accounts do not belong to this tenant');
    }

    const foundFundIds = new Set(funds.map((fund) => fund.id));
    if (fundIds.some((id) => !foundFundIds.has(id))) {
      throw new BadRequestException('One or more funds do not belong to this tenant');
    }

    const foundDepartmentIds = new Set(departments.map((department) => department.id));
    if (departmentIds.some((id) => !foundDepartmentIds.has(id))) {
      throw new BadRequestException('One or more departments do not belong to this tenant');
    }

    if (churchId && !church) {
      throw new BadRequestException('Church does not belong to this tenant');
    }
  }
}
