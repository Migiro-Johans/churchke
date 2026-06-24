import { Module } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { GivingModule } from '../giving/giving.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { SchedulerService } from './scheduler.service';

@Module({
  // GivingModule exports RecurringGivingService; WorkflowsModule exports the engine.
  imports: [GivingModule, WorkflowsModule],
  providers: [SchedulerService, PrismaService]
})
export class SchedulerModule {}
