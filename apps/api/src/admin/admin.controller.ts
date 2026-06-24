import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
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
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('audit-logs')
  @RequirePermission('admin:view')
  listAuditLogs(@Req() request: AuthenticatedRequest, @Query() query: ListAuditLogsDto) {
    return this.admin.listAuditLogs(request.user.tenantId, {
      take: query.take ? Number(query.take) : undefined,
      action: query.action,
      entity: query.entity
    });
  }

  @Get('users')
  @RequirePermission('admin:view')
  listUsers(@Req() request: AuthenticatedRequest) {
    return this.admin.listUsers(request.user.tenantId);
  }

  @Get('roles')
  @RequirePermission('admin:view')
  listRoles(@Req() request: AuthenticatedRequest) {
    return this.admin.listRoles(request.user.tenantId);
  }

  @Get('security-overview')
  @RequirePermission('admin:view')
  securityOverview(@Req() request: AuthenticatedRequest) {
    return this.admin.securityOverview(request.user.tenantId);
  }
}
