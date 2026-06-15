import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { ReconcileContributionDto, RecordContributionDto } from './dto';
import { GivingService } from './giving.service';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Giving')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('giving')
export class GivingController {
  constructor(private readonly giving: GivingService) {}

  @Get('funds')
  @Roles('treasurer', 'church_admin', 'auditor')
  listFunds(@Req() request: AuthenticatedRequest) {
    return this.giving.listFunds(request.user.tenantId);
  }

  @Get('contributions')
  @Roles('treasurer', 'church_admin', 'auditor')
  listContributions(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.giving.listContributions(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('contributions')
  @Roles('treasurer', 'church_admin')
  recordContribution(@Req() request: AuthenticatedRequest, @Body() body: RecordContributionDto) {
    return this.giving.recordContribution(request.user.tenantId, body);
  }

  @Post('contributions/:id/reconcile')
  @Roles('treasurer', 'church_admin')
  reconcileContribution(
    @Req() request: AuthenticatedRequest,
    @Param('id') contributionId: string,
    @Body() body: ReconcileContributionDto
  ) {
    return this.giving.reconcileContribution(request.user.tenantId, contributionId, request.user.sub, body);
  }

  @Post('contributions/:id/receipt/send')
  @Roles('treasurer', 'church_admin')
  sendReceipt(@Req() request: AuthenticatedRequest, @Param('id') contributionId: string) {
    return this.giving.sendReceipt(request.user.tenantId, contributionId, request.user.sub);
  }
}
