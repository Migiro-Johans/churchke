import { Module } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuthModule } from '../auth/auth.module';
import { ErpController } from './erp.controller';
import { ErpService } from './erp.service';

@Module({
  imports: [AuthModule],
  providers: [ErpService, PrismaService],
  controllers: [ErpController]
})
export class ErpModule {}
