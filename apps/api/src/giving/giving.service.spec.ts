import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GivingService } from './giving.service';

describe('GivingService', () => {
  it('requires a fund identifier when recording a contribution', async () => {
    const service = new GivingService({} as never, {} as never, {} as never);

    await expect(
      service.recordContribution('tenant-1', {
        amount: 1000,
        channel: 'MPESA'
      })
    ).rejects.toThrow(BadRequestException);
  });

  it('requires an asset account and revenue account during reconciliation', async () => {
    const prisma = {
      contribution: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'contribution-1',
          tenantId: 'tenant-1',
          fundId: 'fund-1',
          amount: 1000,
          status: 'PENDING',
          fund: { name: 'Tithe' }
        })
      },
      account: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'cash-1', tenantId: 'tenant-1', type: 'EXPENSE' },
          { id: 'revenue-1', tenantId: 'tenant-1', type: 'REVENUE' }
        ])
      }
    };
    const service = new GivingService(prisma as never, {} as never, {} as never);

    await expect(
      service.reconcileContribution('tenant-1', 'contribution-1', 'user-1', {
        assetAccountId: 'cash-1',
        revenueAccountId: 'revenue-1'
      })
    ).rejects.toThrow(BadRequestException);
  });
});
