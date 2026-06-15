import { Injectable } from '@nestjs/common';

@Injectable()
export class EmailService {
  async send(input: { to: string; subject: string; html: string }) {
    return { channel: 'email', providerMessageId: `mail_${Date.now()}`, status: 'accepted', ...input };
  }
}
