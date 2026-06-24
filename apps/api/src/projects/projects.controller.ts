import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import {
  CreateMilestoneDto,
  CreateProjectDto,
  CreateTaskDto,
  UpdateMilestoneDto,
  UpdateProjectDto,
  UpdateTaskDto
} from './dto';
import { ProjectsService } from './projects.service';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  listProjects(@Req() request: AuthenticatedRequest) {
    return this.projects.listProjects(request.user.tenantId);
  }

  @Get(':id')
  getProject(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.projects.getProject(request.user.tenantId, id);
  }

  @Post()
  @RequirePermission('projects:write')
  createProject(@Req() request: AuthenticatedRequest, @Body() body: CreateProjectDto) {
    return this.projects.createProject(request.user.tenantId, request.user.sub, body);
  }

  @Patch(':id')
  @RequirePermission('projects:write')
  updateProject(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateProjectDto
  ) {
    return this.projects.updateProject(request.user.tenantId, id, body);
  }

  @Delete(':id')
  @RequirePermission('projects:write')
  deleteProject(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.projects.deleteProject(request.user.tenantId, id, request.user.sub);
  }

  @Get(':id/tasks')
  listTasks(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.projects.listTasks(request.user.tenantId, id);
  }

  @Post(':id/tasks')
  @RequirePermission('projects:write')
  createTask(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: CreateTaskDto
  ) {
    return this.projects.createTask(request.user.tenantId, id, body);
  }

  @Patch('tasks/:taskId')
  @RequirePermission('projects:write')
  updateTask(
    @Req() request: AuthenticatedRequest,
    @Param('taskId') taskId: string,
    @Body() body: UpdateTaskDto
  ) {
    return this.projects.updateTask(request.user.tenantId, taskId, body);
  }

  @Delete('tasks/:taskId')
  @RequirePermission('projects:write')
  deleteTask(@Req() request: AuthenticatedRequest, @Param('taskId') taskId: string) {
    return this.projects.deleteTask(request.user.tenantId, taskId);
  }

  @Post(':id/milestones')
  @RequirePermission('projects:write')
  createMilestone(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: CreateMilestoneDto
  ) {
    return this.projects.createMilestone(request.user.tenantId, id, body);
  }

  @Patch('milestones/:mid')
  @RequirePermission('projects:write')
  updateMilestone(
    @Req() request: AuthenticatedRequest,
    @Param('mid') mid: string,
    @Body() body: UpdateMilestoneDto
  ) {
    return this.projects.updateMilestone(request.user.tenantId, mid, body);
  }
}
