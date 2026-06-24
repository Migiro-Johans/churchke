import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { AutomationEngineService } from './automation-engine.service';
import { AutomationsService } from './automations.service';
import { TasksService } from './tasks.service';
import { WorkflowsService } from './workflows.service';
import { AutomationsController, TasksController, WorkflowsController } from './workflows.controller';

@Module({
  imports: [AuthModule],
  controllers: [WorkflowsController, AutomationsController, TasksController],
  providers: [
    AutomationEngineService,
    WorkflowsService,
    AutomationsService,
    TasksService,
    PrismaService,
    SmsService,
    EmailService
  ],
  // The engine is consumed by FormsModule (on submit) and SchedulerModule (cron).
  exports: [AutomationEngineService]
})
export class WorkflowsModule {}
