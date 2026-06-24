import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { PaymentService } from '../integrations/payment.service';
import { SmsService } from '../integrations/sms.service';
import { GivingController } from './giving.controller';
import { GivingService } from './giving.service';
import { RecurringGivingService } from './recurring-giving.service';

@Module({
  imports: [AuthModule],
  controllers: [GivingController],
  providers: [GivingService, RecurringGivingService, PrismaService, EmailService, SmsService, PaymentService],
  // Exported so the SchedulerModule can process due recurring gifts on a cron.
  exports: [RecurringGivingService]
})
export class GivingModule {}
