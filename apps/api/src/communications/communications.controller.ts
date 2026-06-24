import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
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
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('communications')
export class CommunicationsController {
  constructor(private readonly communications: CommunicationsService) {}

  @Get('segments')
  @RequirePermission('communications:write')
  segments(@Req() request: AuthenticatedRequest) {
    return this.communications.listSegments(request.user.tenantId);
  }

  @Get()
  @RequirePermission('communications:write')
  list(@Req() request: AuthenticatedRequest, @Query('take') take?: string) {
    return this.communications.listCommunications(request.user.tenantId, take ? Number(take) : undefined);
  }

  @Post('broadcast')
  @RequirePermission('communications:write')
  broadcast(@Req() request: AuthenticatedRequest, @Body() body: BroadcastDto) {
    return this.communications.broadcast(request.user.tenantId, request.user.sub, body);
  }
}
