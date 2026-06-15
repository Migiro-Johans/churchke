import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../auth/rbac';
import { RolesGuard } from '../auth/roles.guard';
import { CreateEventDto, UpdateEventDto } from './dto';
import { EventsService } from './events.service';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

type EventScope = 'upcoming' | 'past' | 'all';

@ApiTags('Events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  // Reads are visible to any authenticated user: no @Roles means RolesGuard allows all.
  @Get()
  list(@Req() request: AuthenticatedRequest, @Query('scope') scope?: EventScope) {
    return this.events.listEvents(request.user.tenantId, scope ?? 'all');
  }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.events.getEvent(request.user.tenantId, id);
  }

  @Post()
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  create(@Req() request: AuthenticatedRequest, @Body() body: CreateEventDto) {
    return this.events.createEvent(request.user.tenantId, request.user.sub, body);
  }

  @Patch(':id')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  update(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() body: UpdateEventDto) {
    return this.events.updateEvent(request.user.tenantId, id, body);
  }

  @Delete(':id')
  @Roles('church_admin', 'district_pastor', 'department_leader', 'platform_admin')
  remove(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.events.deleteEvent(request.user.tenantId, id, request.user.sub);
  }
}
