import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { GivingController } from './giving.controller';
import { GivingService } from './giving.service';

@Module({
  imports: [AuthModule],
  controllers: [GivingController],
  providers: [GivingService, PrismaService]
})
export class GivingModule {}
