import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import { CreatePastoralRequestDto, UpdatePastoralRequestDto } from './dto';
import { PortalService } from './portal.service';
import { RecurringGivingService } from '../giving/recurring-giving.service';
import { CreateRecurringGiftDto, GiveOnceDto, UpdateRecurringGiftDto } from '../giving/dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Portal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('portal')
export class PortalController {
  constructor(
    private readonly portal: PortalService,
    private readonly recurring: RecurringGivingService
  ) {}

  @Get('me')
  @RequirePermission('portal:read')
  me(@Req() request: AuthenticatedRequest) {
    return this.portal.me(request.user.tenantId, request.user.sub);
  }

  @Get('funds')
  @RequirePermission('portal:read')
  funds(@Req() request: AuthenticatedRequest) {
    return this.portal.listFunds(request.user.tenantId);
  }

  // One-time online gift (charges the payment gateway, records a contribution).
  @Post('me/give')
  @RequirePermission('portal:read')
  giveOnce(@Req() request: AuthenticatedRequest, @Body() body: GiveOnceDto) {
    return this.recurring.giveOnce(request.user.tenantId, request.user.sub, body);
  }

  @Get('me/recurring')
  @RequirePermission('portal:read')
  listRecurring(@Req() request: AuthenticatedRequest) {
    return this.recurring.listForMember(request.user.tenantId, request.user.sub);
  }

  @Post('me/recurring')
  @RequirePermission('portal:read')
  createRecurring(@Req() request: AuthenticatedRequest, @Body() body: CreateRecurringGiftDto) {
    return this.recurring.createForMember(request.user.tenantId, request.user.sub, body);
  }

  @Patch('me/recurring/:id')
  @RequirePermission('portal:read')
  updateRecurring(
    @Req() request: AuthenticatedRequest,
    @Param('id') recurringId: string,
    @Body() body: UpdateRecurringGiftDto
  ) {
    return this.recurring.updateForMember(request.user.tenantId, request.user.sub, recurringId, body);
  }

  @Get('me/contributions')
  @RequirePermission('portal:read')
  contributions(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.portal.listContributions(request.user.tenantId, request.user.sub, take ? Number(take) : undefined);
  }

  @Get('me/pledges')
  @RequirePermission('portal:read')
  pledges(@Req() request: AuthenticatedRequest) {
    return this.portal.listPledges(request.user.tenantId, request.user.sub);
  }

  @Post('me/contributions/:id/receipt')
  @RequirePermission('portal:read')
  sendReceipt(@Req() request: AuthenticatedRequest, @Param('id') contributionId: string) {
    return this.portal.sendReceipt(request.user.tenantId, request.user.sub, contributionId);
  }

  @Post('requests')
  @RequirePermission('portal:read')
  createRequest(@Req() request: AuthenticatedRequest, @Body() body: CreatePastoralRequestDto) {
    return this.portal.createRequest(request.user.tenantId, request.user.sub, body);
  }

  @Get('requests')
  @RequirePermission('portal:read')
  myRequests(@Req() request: AuthenticatedRequest) {
    return this.portal.listMyRequests(request.user.tenantId, request.user.sub);
  }

  @Get('requests/manage')
  @RequirePermission('requests:manage')
  manageRequests(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.portal.listManagedRequests(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Patch('requests/:id')
  @RequirePermission('requests:manage')
  updateRequest(
    @Req() request: AuthenticatedRequest,
    @Param('id') requestId: string,
    @Body() body: UpdatePastoralRequestDto
  ) {
    return this.portal.updateRequest(request.user.tenantId, request.user.sub, requestId, body);
  }
}
