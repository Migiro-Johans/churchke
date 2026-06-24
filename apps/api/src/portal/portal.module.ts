import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { PaymentService } from '../integrations/payment.service';
import { SmsService } from '../integrations/sms.service';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import { RecurringGivingService } from '../giving/recurring-giving.service';

@Module({
  imports: [AuthModule],
  controllers: [PortalController],
  providers: [PortalService, RecurringGivingService, PrismaService, EmailService, SmsService, PaymentService]
})
export class PortalModule {}
