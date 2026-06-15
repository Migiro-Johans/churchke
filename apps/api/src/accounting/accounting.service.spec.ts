import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AccountingService } from './accounting.service';

describe('AccountingService', () => {
  const service = new AccountingService({} as never);

  it('accepts balanced double-entry journal lines', () => {
    expect(() =>
      service.validateBalanced([
        { accountId: 'cash', debit: 1000, credit: 0 },
        { accountId: 'tithe-revenue', debit: 0, credit: 1000 }
      ])
    ).not.toThrow();
  });

  it('rejects unbalanced journals', () => {
    expect(() =>
      service.validateBalanced([
        { accountId: 'cash', debit: 1000, credit: 0 },
        { accountId: 'offering-revenue', debit: 0, credit: 900 }
      ])
    ).toThrow(BadRequestException);
  });
});
