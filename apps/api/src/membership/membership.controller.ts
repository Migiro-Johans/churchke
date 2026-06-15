import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { CreateMemberDto } from './dto';
import { MembershipService } from './membership.service';

type AuthenticatedRequest = {
  user: {
    tenantId: string;
  };
};

@ApiTags('Membership')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('membership')
export class MembershipController {
  constructor(private readonly membership: MembershipService) {}

  @Get('org-units')
  @Roles('treasurer', 'church_admin', 'auditor')
  orgUnits(@Req() request: AuthenticatedRequest) {
    return this.membership.listOrgUnits(request.user.tenantId);
  }

  @Get('members')
  @Roles('treasurer', 'church_admin', 'auditor')
  members(
    @Req() request: AuthenticatedRequest,
    @Query('search') search?: string,
    @Query('take') take?: string
  ) {
    return this.membership.listMembers(request.user.tenantId, search, take ? Number(take) : undefined);
  }

  @Post('members')
  @Roles('church_admin')
  createMember(@Req() request: AuthenticatedRequest, @Body() body: CreateMemberDto) {
    return this.membership.createMember(request.user.tenantId, body);
  }
}
