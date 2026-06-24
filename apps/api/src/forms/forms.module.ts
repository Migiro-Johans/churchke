import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { WorkflowsModule } from '../workflows/workflows.module';
import { FormsController, PublicFormsController } from './forms.controller';
import { FormsService } from './forms.service';

@Module({
  // WorkflowsModule provides the AutomationEngineService fired on submit.
  imports: [AuthModule, WorkflowsModule],
  controllers: [FormsController, PublicFormsController],
  providers: [FormsService, PrismaService]
})
export class FormsModule {}
