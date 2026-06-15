import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { CommunicationsService } from './communications.service';
import { BroadcastDto } from './dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Communications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('communications')
export class CommunicationsController {
  constructor(private readonly communications: CommunicationsService) {}

  @Get('segments')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  segments(@Req() request: AuthenticatedRequest) {
    return this.communications.listSegments(request.user.tenantId);
  }

  @Get()
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  list(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.communications.listCommunications(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('broadcast')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  broadcast(@Req() request: AuthenticatedRequest, @Body() body: BroadcastDto) {
    return this.communications.broadcast(request.user.tenantId, request.user.sub, body);
  }
}
