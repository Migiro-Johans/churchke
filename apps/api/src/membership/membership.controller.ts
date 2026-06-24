import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import { CreateMemberDto } from './dto';
import { MembershipService } from './membership.service';

type AuthenticatedRequest = {
  user: {
    tenantId: string;
  };
};

@ApiTags('Membership')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('membership')
export class MembershipController {
  constructor(private readonly membership: MembershipService) {}

  @Get('org-units')
  @RequirePermission('members:read', 'members:write')
  orgUnits(@Req() request: AuthenticatedRequest) {
    return this.membership.listOrgUnits(request.user.tenantId);
  }

  @Get('members')
  @RequirePermission('members:read', 'members:write')
  members(
    @Req() request: AuthenticatedRequest,
    @Query('search') search?: string,
    @Query('take') take?: string
  ) {
    return this.membership.listMembers(request.user.tenantId, search, take ? Number(take) : undefined);
  }

  @Post('members')
  @RequirePermission('members:write')
  createMember(@Req() request: AuthenticatedRequest, @Body() body: CreateMemberDto) {
    return this.membership.createMember(request.user.tenantId, body);
  }
}
