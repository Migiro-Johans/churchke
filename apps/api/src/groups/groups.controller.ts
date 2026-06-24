import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RequirePermission } from '../auth/rbac';
import { PermissionGuard } from '../auth/permission.guard';
import { GroupsService } from './groups.service';
import { AddGroupMemberDto, CreateGroupDto, UpdateGroupDto } from './dto';

type AuthenticatedRequest = {
  user: {
    sub: string;
    tenantId: string;
    roles: string[];
  };
};

@ApiTags('Groups')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  listGroups(@Req() request: AuthenticatedRequest) {
    return this.groups.listGroups(request.user.tenantId);
  }

  @Post()
  @RequirePermission('groups:write')
  createGroup(@Req() request: AuthenticatedRequest, @Body() body: CreateGroupDto) {
    return this.groups.createGroup(this.actor(request), body);
  }

  @Patch(':id')
  @RequirePermission('groups:write')
  updateGroup(@Req() request: AuthenticatedRequest, @Param('id') groupId: string, @Body() body: UpdateGroupDto) {
    return this.groups.updateGroup(this.actor(request), groupId, body);
  }

  @Delete(':id')
  @RequirePermission('groups:write')
  deleteGroup(@Req() request: AuthenticatedRequest, @Param('id') groupId: string) {
    return this.groups.deleteGroup(this.actor(request), groupId);
  }

  @Get(':id/members')
  listMembers(@Req() request: AuthenticatedRequest, @Param('id') groupId: string) {
    return this.groups.listMembers(request.user.tenantId, groupId);
  }

  @Post(':id/members')
  @RequirePermission('groups:write')
  addMember(@Req() request: AuthenticatedRequest, @Param('id') groupId: string, @Body() body: AddGroupMemberDto) {
    return this.groups.addMember(this.actor(request), groupId, body);
  }

  @Delete(':id/members/:memberId')
  @RequirePermission('groups:write')
  removeMember(
    @Req() request: AuthenticatedRequest,
    @Param('id') groupId: string,
    @Param('memberId') memberId: string
  ) {
    return this.groups.removeMember(this.actor(request), groupId, memberId);
  }

  private actor(request: AuthenticatedRequest) {
    return {
      actorId: request.user.sub,
      tenantId: request.user.tenantId,
      roles: request.user.roles
    };
  }
}
