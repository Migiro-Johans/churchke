import { Injectable } from '@nestjs/common';

@Injectable()
export class SmsService {
  async send(input: { to: string; message: string }) {
    return { channel: 'sms', providerMessageId: `sms_${Date.now()}`, status: 'accepted', ...input };
  }
}
