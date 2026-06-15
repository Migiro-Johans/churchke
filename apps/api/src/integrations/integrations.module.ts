import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { MpesaService } from './mpesa.service';
import { SmsService } from './sms.service';
import { WhatsAppService } from './whatsapp.service';

@Module({
  providers: [MpesaService, WhatsAppService, SmsService, EmailService],
  exports: [MpesaService, WhatsAppService, SmsService, EmailService]
})
export class IntegrationsModule {}
