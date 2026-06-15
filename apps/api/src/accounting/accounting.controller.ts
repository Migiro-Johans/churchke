import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccountingService } from './accounting.service';
import { PostJournalEntryDto } from './dto';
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
  @Roles('treasurer', 'church_admin')
  postJournalEntry(
    @Req() request: { user: { sub: string; tenantId: string } },
    @Body() body: PostJournalEntryDto
  ) {
    return this.accounting.postJournalEntry({
      ...body,
      tenantId: request.user.tenantId,
      postedById: request.user.sub
    });
  }

  @Get('trial-balance')
  @Roles('treasurer', 'church_admin', 'auditor')
  trialBalance(@Req() request: { user: { tenantId: string } }) {
    return this.accounting.trialBalance(request.user.tenantId);
  }

  @Get('budget-vs-actual')
  @Roles('treasurer', 'church_admin', 'auditor')
  budgetVsActual(@Req() request: { user: { tenantId: string } }, @Query('churchYear') churchYear?: string) {
    return this.accounting.budgetVsActual(request.user.tenantId, churchYear ? Number(churchYear) : undefined);
  }

  @Get('statements')
  statements() {
    return {
      reports: ['Trial Balance', 'Balance Sheet', 'Income Statement', 'Cash Flow', 'Budget vs Actual'],
      exports: ['PDF', 'Excel', 'CSV'],
      generatedAt: new Date().toISOString()
    };
  }
}
