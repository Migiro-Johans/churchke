import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import { AttendanceService } from './attendance.service';
import { BulkCheckInDto, CheckInDto } from './dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Attendance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('events')
  @RequirePermission('attendance:record', 'reports:read')
  listEvents(
    @Req() request: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.attendance.listEvents(request.user.tenantId, from, to);
  }

  @Post('check-in')
  @RequirePermission('attendance:record')
  checkIn(@Req() request: AuthenticatedRequest, @Body() body: CheckInDto) {
    return this.attendance.checkIn(request.user.tenantId, request.user.sub, body);
  }

  @Post('bulk')
  @RequirePermission('attendance:record')
  bulkCheckIn(@Req() request: AuthenticatedRequest, @Body() body: BulkCheckInDto) {
    return this.attendance.bulkCheckIn(request.user.tenantId, request.user.sub, body);
  }

  @Get('event/:eventId')
  @RequirePermission('attendance:record', 'reports:read')
  listEventRecords(@Req() request: AuthenticatedRequest, @Param('eventId') eventId: string) {
    return this.attendance.listEventRecords(request.user.tenantId, eventId);
  }

  @Get('report')
  @RequirePermission('attendance:record', 'reports:read')
  report(
    @Req() request: AuthenticatedRequest,
    @Query('eventId') eventId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.attendance.report(request.user.tenantId, eventId, departmentId, from, to);
  }

  @Get('summary')
  @RequirePermission('attendance:record', 'reports:read')
  summary(@Req() request: AuthenticatedRequest) {
    return this.attendance.summary(request.user.tenantId);
  }
}
