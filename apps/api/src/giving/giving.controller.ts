import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import { ReconcileContributionDto, RecordContributionDto } from './dto';
import { GivingService } from './giving.service';
import { RecurringGivingService } from './recurring-giving.service';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Giving')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('giving')
export class GivingController {
  constructor(
    private readonly giving: GivingService,
    private readonly recurring: RecurringGivingService
  ) {}

  @Get('funds')
  @RequirePermission('giving:write', 'accounting:read')
  listFunds(@Req() request: AuthenticatedRequest) {
    return this.giving.listFunds(request.user.tenantId);
  }

  @Get('contributions')
  @RequirePermission('giving:write', 'accounting:read')
  listContributions(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.giving.listContributions(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('contributions')
  @RequirePermission('giving:write')
  recordContribution(@Req() request: AuthenticatedRequest, @Body() body: RecordContributionDto) {
    return this.giving.recordContribution(request.user.tenantId, body);
  }

  @Post('contributions/:id/reconcile')
  @RequirePermission('giving:write')
  reconcileContribution(
    @Req() request: AuthenticatedRequest,
    @Param('id') contributionId: string,
    @Body() body: ReconcileContributionDto
  ) {
    return this.giving.reconcileContribution(request.user.tenantId, contributionId, request.user.sub, body);
  }

  @Post('contributions/:id/receipt/send')
  @RequirePermission('giving:write')
  sendReceipt(@Req() request: AuthenticatedRequest, @Param('id') contributionId: string) {
    return this.giving.sendReceipt(request.user.tenantId, contributionId, request.user.sub);
  }

  @Get('recurring')
  @RequirePermission('giving:write', 'accounting:read')
  listRecurring(@Req() request: AuthenticatedRequest) {
    return this.recurring.listAll(request.user.tenantId);
  }

  // Process all recurring gifts that are due. A daily cron should call this;
  // the admin UI also exposes it as a manual "Run due" action.
  @Post('recurring/run')
  @RequirePermission('giving:write')
  runRecurring(@Req() request: AuthenticatedRequest) {
    return this.recurring.processDue(request.user.tenantId);
  }
}
