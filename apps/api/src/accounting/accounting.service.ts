import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

export type JournalLineInput = {
  accountId: string;
  fundId?: string;
  departmentId?: string;
  debit: number;
  credit: number;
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
    const debit = lines.reduce((sum, line) => sum + Number(line.debit || 0), 0);
    const credit = lines.reduce((sum, line) => sum + Number(line.credit || 0), 0);
    if (lines.length < 2 || Math.round(debit * 100) !== Math.round(credit * 100)) {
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
            debit: line.debit,
            credit: line.credit,
            memo: line.memo
          }))
        }
      },
      include: { lines: true }
    });
  }
}
