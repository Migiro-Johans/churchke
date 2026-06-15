import { Injectable } from '@nestjs/common';

@Injectable()
export class WhatsAppService {
  async sendTemplate(input: { to: string; template: string; variables: Record<string, string> }) {
    return { channel: 'whatsapp', providerMessageId: `wa_${Date.now()}`, status: 'accepted', ...input };
  }
}
