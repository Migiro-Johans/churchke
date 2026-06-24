import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export type ChargeInput = {
  amount: number;
  channel: string;
  reference: string;
  memberId?: string;
};

export type ChargeResult = {
  success: boolean;
  provider: string;
  providerRef: string;
  status: 'succeeded' | 'failed';
};

/**
 * MOCK payment gateway. It always "succeeds" and returns a synthetic provider
 * reference. Swap this out for a real provider (Stripe / Flutterwave / M-Pesa
 * Daraja STK push) — keep the `charge()` shape so callers don't change.
 */
@Injectable()
export class PaymentService {
  async charge(input: ChargeInput): Promise<ChargeResult> {
    return {
      success: true,
      provider: 'mock-gateway',
      providerRef: `PMT-${randomUUID()}`,
      status: 'succeeded'
    };
  }
}
