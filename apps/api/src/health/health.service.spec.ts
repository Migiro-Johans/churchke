import { describe, expect, it, vi } from 'vitest';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns service and database status', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }])
    };
    const service = new HealthService(prisma as never);

    const status = await service.status();

    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
    expect(status.status).toBe('ok');
    expect(status.database).toBe('ok');
    expect(status.service).toBe('churchke-api');
  });
});
