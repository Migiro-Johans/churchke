import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { AdminService } from './admin.service';
import { ListAuditLogsDto } from './dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('audit-logs')
  @Roles('church_admin', 'platform_admin', 'auditor')
  listAuditLogs(@Req() request: AuthenticatedRequest, @Query() query: ListAuditLogsDto) {
    return this.admin.listAuditLogs(request.user.tenantId, {
      take: query.take ? Number(query.take) : undefined,
      action: query.action,
      entity: query.entity
    });
  }

  @Get('users')
  @Roles('church_admin', 'platform_admin', 'auditor')
  listUsers(@Req() request: AuthenticatedRequest) {
    return this.admin.listUsers(request.user.tenantId);
  }

  @Get('roles')
  @Roles('church_admin', 'platform_admin', 'auditor')
  listRoles(@Req() request: AuthenticatedRequest) {
    return this.admin.listRoles(request.user.tenantId);
  }

  @Get('security-overview')
  @Roles('church_admin', 'platform_admin', 'auditor')
  securityOverview(@Req() request: AuthenticatedRequest) {
    return this.admin.securityOverview(request.user.tenantId);
  }
}
