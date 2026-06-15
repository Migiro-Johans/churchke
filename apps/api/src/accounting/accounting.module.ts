import { Module } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AccountingService } from './accounting.service';
import { AccountingController } from './accounting.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [AccountingService, PrismaService],
  controllers: [AccountingController],
  exports: [AccountingService]
})
export class AccountingModule {}
