import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { ErpService } from './erp.service';

@ApiTags('ERP')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('erp')
export class ErpController {
  constructor(private readonly erp: ErpService) {}

  @Get('modules')
  modules() {
    return this.erp.modules();
  }

  @Get('dashboard')
  dashboard(@Req() request: { user: { tenantId: string } }) {
    return this.erp.dashboard(request.user.tenantId);
  }
}
