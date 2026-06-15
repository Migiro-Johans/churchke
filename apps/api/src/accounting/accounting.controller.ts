import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccountingService, JournalLineInput } from './accounting.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';

@ApiTags('Accounting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('accounting')
export class AccountingController {
  constructor(private readonly accounting: AccountingService) {}

  @Get('accounts')
  @Roles('treasurer', 'church_admin', 'auditor')
  accounts(@Req() request: { user: { tenantId: string } }) {
    return this.accounting.listAccounts(request.user.tenantId);
  }

  @Get('journal-entries')
  @Roles('treasurer', 'church_admin', 'auditor')
  journalEntries(@Req() request: { user: { tenantId: string } }, @Query('take') take?: string) {
    return this.accounting.listJournalEntries(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('journal-entries')
  @Roles('treasurer', 'church_admin', 'auditor')
  postJournalEntry(
    @Req() request: { user: { sub: string; tenantId: string } },
    @Body() body: { churchId?: string; description: string; source: string; lines: JournalLineInput[] }
  ) {
    return this.accounting.postJournalEntry({
      ...body,
      tenantId: request.user.tenantId,
      postedById: request.user.sub
    });
  }

  @Get('statements')
  statements() {
    return {
      reports: ['Trial Balance', 'Balance Sheet', 'Income Statement', 'Cash Flow', 'Budget vs Actual'],
      exports: ['PDF', 'Excel', 'CSV']
    };
  }
}
