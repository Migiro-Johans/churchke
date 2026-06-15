import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../integrations/email.service';
import { SmsService } from '../integrations/sms.service';
import { WhatsAppService } from '../integrations/whatsapp.service';
import { CommunicationsController } from './communications.controller';
import { CommunicationsService } from './communications.service';

@Module({
  imports: [AuthModule],
  controllers: [CommunicationsController],
  providers: [CommunicationsService, PrismaService, EmailService, SmsService, WhatsAppService]
})
export class CommunicationsModule {}
