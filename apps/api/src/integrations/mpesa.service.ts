import { Injectable } from '@nestjs/common';

@Injectable()
export class MpesaService {
  async initiateStkPush(input: { phone: string; amount: number; accountReference: string; callbackUrl: string }) {
    return {
      provider: 'mpesa-daraja',
      status: 'queued',
      merchantRequestId: `MR-${Date.now()}`,
      checkoutRequestId: `CK-${Date.now()}`,
      ...input
    };
  }

  async reconcileTransaction(input: { receiptNumber: string; amount: number; phone: string }) {
    return { status: 'matched', confidence: 0.98, ...input };
  }
}
