import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccountingService } from './accounting.service';
import { PostJournalEntryDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';

@ApiTags('Accounting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('accounting')
export class AccountingController {
  constructor(private readonly accounting: AccountingService) {}

  @Get('accounts')
  @RequirePermission('accounting:read', 'accounting:post')
  accounts(@Req() request: { user: { tenantId: string } }) {
    return this.accounting.listAccounts(request.user.tenantId);
  }

  @Get('journal-entries')
  @RequirePermission('accounting:read', 'accounting:post')
  journalEntries(@Req() request: { user: { tenantId: string } }, @Query('take') take?: string) {
    return this.accounting.listJournalEntries(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('journal-entries')
  @RequirePermission('accounting:post')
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
  @RequirePermission('accounting:read', 'accounting:post')
  trialBalance(@Req() request: { user: { tenantId: string } }) {
    return this.accounting.trialBalance(request.user.tenantId);
  }

  @Get('budget-vs-actual')
  @RequirePermission('accounting:read', 'accounting:post')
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
