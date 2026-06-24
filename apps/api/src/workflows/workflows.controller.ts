import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/rbac';
import {
  AddCardDto,
  CreateAutomationDto,
  CreateWorkflowDto,
  UpdateAutomationDto,
  UpdateTaskDto,
  UpdateWorkflowDto
} from './dto';
import { AutomationsService } from './automations.service';
import { TasksService } from './tasks.service';
import { WorkflowsService } from './workflows.service';

type AuthenticatedRequest = { user: { sub: string; tenantId: string; roles: string[] } };

@ApiTags('Workflows')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('workflows')
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.workflows.list(req.user.tenantId);
  }

  @Post()
  @RequirePermission('workflows:write')
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateWorkflowDto) {
    return this.workflows.create(req.user.tenantId, body);
  }

  @Get(':id')
  get(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.workflows.get(req.user.tenantId, id);
  }

  @Patch(':id')
  @RequirePermission('workflows:write')
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: UpdateWorkflowDto) {
    return this.workflows.update(req.user.tenantId, id, body);
  }

  @Get(':id/cards')
  listCards(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.workflows.listCards(req.user.tenantId, id);
  }

  @Post(':id/cards')
  @RequirePermission('workflows:write')
  addCard(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: AddCardDto) {
    return this.workflows.addCard(req.user.tenantId, id, body.memberId);
  }

  @Post(':id/cards/:cardId/advance')
  @RequirePermission('workflows:write')
  advanceCard(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('cardId') cardId: string) {
    return this.workflows.advanceCard(req.user.tenantId, id, cardId);
  }

  @Delete(':id/cards/:cardId')
  @RequirePermission('workflows:write')
  removeCard(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('cardId') cardId: string) {
    return this.workflows.removeCard(req.user.tenantId, id, cardId);
  }
}

@ApiTags('Automations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('automations')
export class AutomationsController {
  constructor(private readonly automations: AutomationsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.automations.list(req.user.tenantId);
  }

  @Post()
  @RequirePermission('workflows:write')
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateAutomationDto) {
    return this.automations.create(req.user.tenantId, body);
  }

  @Patch(':id')
  @RequirePermission('workflows:write')
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: UpdateAutomationDto) {
    return this.automations.update(req.user.tenantId, id, body);
  }

  @Delete(':id')
  @RequirePermission('workflows:write')
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.automations.remove(req.user.tenantId, id);
  }
}

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  // Default to the caller's own tasks; pass ?scope=all to widen (still tenant-scoped).
  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query('scope') scope?: string,
    @Query('status') status?: string
  ) {
    const assigneeUserId = scope === 'all' ? undefined : req.user.sub;
    return this.tasks.list(req.user.tenantId, { assigneeUserId, status });
  }

  @Patch(':id')
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: UpdateTaskDto) {
    return this.tasks.update(req.user.tenantId, id, body);
  }
}
