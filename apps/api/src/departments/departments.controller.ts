import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { DepartmentsService } from './departments.service';
import {
  AddDepartmentMemberDto,
  CreateActivityDto,
  CreateDepartmentDto,
  UpdateActivityDto,
  UpdateDepartmentDto
} from './dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Departments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  listDepartments(@Req() request: AuthenticatedRequest) {
    return this.departments.listDepartments(request.user.tenantId);
  }

  @Post()
  @Roles('church_admin', 'platform_admin')
  createDepartment(@Req() request: AuthenticatedRequest, @Body() body: CreateDepartmentDto) {
    return this.departments.createDepartment(this.actor(request), body);
  }

  @Patch(':id')
  @Roles('church_admin', 'platform_admin')
  updateDepartment(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Body() body: UpdateDepartmentDto
  ) {
    return this.departments.updateDepartment(this.actor(request), departmentId, body);
  }

  @Delete(':id')
  @Roles('church_admin', 'platform_admin')
  deleteDepartment(@Req() request: AuthenticatedRequest, @Param('id') departmentId: string) {
    return this.departments.deleteDepartment(this.actor(request), departmentId);
  }

  @Get(':id/members')
  listMembers(@Req() request: AuthenticatedRequest, @Param('id') departmentId: string) {
    return this.departments.listMembers(request.user.tenantId, departmentId);
  }

  @Post(':id/members')
  @Roles('church_admin', 'platform_admin', 'department_leader')
  addMember(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Body() body: AddDepartmentMemberDto
  ) {
    return this.departments.addMember(this.actor(request), departmentId, body);
  }

  @Delete(':id/members/:memberId')
  @Roles('church_admin', 'platform_admin', 'department_leader')
  removeMember(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Param('memberId') memberId: string
  ) {
    return this.departments.removeMember(this.actor(request), departmentId, memberId);
  }

  @Get(':id/activities')
  listActivities(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Query('churchYear') churchYear?: string
  ) {
    return this.departments.listActivities(
      request.user.tenantId,
      departmentId,
      churchYear ? Number(churchYear) : undefined
    );
  }

  @Post(':id/activities')
  @Roles('church_admin', 'platform_admin', 'department_leader')
  createActivity(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Body() body: CreateActivityDto
  ) {
    return this.departments.createActivity(this.actor(request), departmentId, body);
  }

  @Patch('activities/:activityId')
  @Roles('church_admin', 'platform_admin', 'department_leader')
  updateActivity(
    @Req() request: AuthenticatedRequest,
    @Param('activityId') activityId: string,
    @Body() body: UpdateActivityDto
  ) {
    return this.departments.updateActivity(this.actor(request), activityId, body);
  }

  @Get(':id/budget-summary')
  budgetSummary(
    @Req() request: AuthenticatedRequest,
    @Param('id') departmentId: string,
    @Query('churchYear') churchYear?: string
  ) {
    return this.departments.budgetSummary(
      request.user.tenantId,
      departmentId,
      churchYear ? Number(churchYear) : undefined
    );
  }

  private actor(request: AuthenticatedRequest) {
    return {
      actorId: request.user.sub,
      tenantId: request.user.tenantId,
      roles: request.user.roles
    };
  }
}
