import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async status() {
    const startedAt = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;

    return {
      status: 'ok',
      service: 'churchke-api',
      version: '0.1.0',
      database: 'ok',
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toISOString()
    };
  }
}
