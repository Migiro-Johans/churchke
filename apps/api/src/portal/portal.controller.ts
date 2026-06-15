import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { CreatePastoralRequestDto, UpdatePastoralRequestDto } from './dto';
import { PortalService } from './portal.service';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Portal')
@ApiBearerAuth()
@Controller('portal')
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return this.portal.me(request.user.tenantId, request.user.sub);
  }

  @Get('me/contributions')
  @UseGuards(JwtAuthGuard)
  contributions(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.portal.listContributions(request.user.tenantId, request.user.sub, take ? Number(take) : undefined);
  }

  @Get('me/pledges')
  @UseGuards(JwtAuthGuard)
  pledges(@Req() request: AuthenticatedRequest) {
    return this.portal.listPledges(request.user.tenantId, request.user.sub);
  }

  @Post('me/contributions/:id/receipt')
  @UseGuards(JwtAuthGuard)
  sendReceipt(@Req() request: AuthenticatedRequest, @Param('id') contributionId: string) {
    return this.portal.sendReceipt(request.user.tenantId, request.user.sub, contributionId);
  }

  @Post('requests')
  @UseGuards(JwtAuthGuard)
  createRequest(@Req() request: AuthenticatedRequest, @Body() body: CreatePastoralRequestDto) {
    return this.portal.createRequest(request.user.tenantId, request.user.sub, body);
  }

  @Get('requests')
  @UseGuards(JwtAuthGuard)
  myRequests(@Req() request: AuthenticatedRequest) {
    return this.portal.listMyRequests(request.user.tenantId, request.user.sub);
  }

  @Get('requests/manage')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('church_admin', 'district_pastor', 'platform_admin')
  manageRequests(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.portal.listManagedRequests(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Patch('requests/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('church_admin', 'district_pastor', 'platform_admin')
  updateRequest(
    @Req() request: AuthenticatedRequest,
    @Param('id') requestId: string,
    @Body() body: UpdatePastoralRequestDto
  ) {
    return this.portal.updateRequest(request.user.tenantId, request.user.sub, requestId, body);
  }
}
