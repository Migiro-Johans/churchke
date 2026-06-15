import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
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
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('events')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin', 'treasurer', 'auditor')
  listEvents(
    @Req() request: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.attendance.listEvents(request.user.tenantId, from, to);
  }

  @Post('check-in')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  checkIn(@Req() request: AuthenticatedRequest, @Body() body: CheckInDto) {
    return this.attendance.checkIn(request.user.tenantId, request.user.sub, body);
  }

  @Post('bulk')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  bulkCheckIn(@Req() request: AuthenticatedRequest, @Body() body: BulkCheckInDto) {
    return this.attendance.bulkCheckIn(request.user.tenantId, request.user.sub, body);
  }

  @Get('event/:eventId')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin', 'treasurer', 'auditor')
  listEventRecords(@Req() request: AuthenticatedRequest, @Param('eventId') eventId: string) {
    return this.attendance.listEventRecords(request.user.tenantId, eventId);
  }

  @Get('report')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin', 'treasurer', 'auditor')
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
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin', 'treasurer', 'auditor')
  summary(@Req() request: AuthenticatedRequest) {
    return this.attendance.summary(request.user.tenantId);
  }
}
