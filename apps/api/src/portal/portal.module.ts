import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

@Module({
  imports: [AuthModule],
  controllers: [PortalController],
  providers: [PortalService, PrismaService, EmailService, SmsService]
})
export class PortalModule {}
