import { Body, Controller, Get, Ip, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/rbac';
import { CreateFormDto, SubmitFormDto, UpdateFormDto } from './dto';
import { FormsService } from './forms.service';

type AuthenticatedRequest = { user: { sub: string; tenantId: string; roles: string[] } };

@ApiTags('Forms')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('forms')
export class FormsController {
  constructor(private readonly forms: FormsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.forms.list(req.user.tenantId);
  }

  @Post()
  @RequirePermission('forms:write')
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateFormDto) {
    return this.forms.create(req.user.tenantId, body);
  }

  @Get(':id')
  get(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.forms.get(req.user.tenantId, id);
  }

  @Patch(':id')
  @RequirePermission('forms:write')
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() body: UpdateFormDto) {
    return this.forms.update(req.user.tenantId, id, body);
  }

  @Get(':id/submissions')
  @RequirePermission('forms:write')
  submissions(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.forms.listSubmissions(req.user.tenantId, id);
  }
}

/**
 * Unauthenticated public surface for connection cards. Keyed by form id (globally
 * unique) rather than slug, since slugs are only unique per tenant. No guards.
 */
@ApiTags('Public Forms')
@Controller('public/forms')
export class PublicFormsController {
  constructor(private readonly forms: FormsService) {}

  @Get(':id')
  render(@Param('id') id: string) {
    return this.forms.publicGet(id);
  }

  @Post(':id/submit')
  submit(@Param('id') id: string, @Body() body: SubmitFormDto, @Ip() ip: string) {
    return this.forms.submit(id, body, ip);
  }
}
