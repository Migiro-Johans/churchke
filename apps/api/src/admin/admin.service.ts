import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listAuditLogs(tenantId: string, options: { take?: number; action?: string; entity?: string } = {}) {
    const where: Prisma.AuditLogWhereInput = {
      tenantId,
      ...(options.action ? { action: options.action } : {}),
      ...(options.entity ? { entity: options.entity } : {})
    };

    const logs = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(options.take ?? 50, 1), 100)
    });

    const actorIds = [...new Set(logs.map((log) => log.actorId).filter((id): id is string => Boolean(id)))];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { tenantId, id: { in: actorIds } },
          select: { id: true, email: true, name: true }
        })
      : [];
    const actorById = new Map(actors.map((actor) => [actor.id, actor]));

    return logs.map((log) => {
      const actor = log.actorId ? actorById.get(log.actorId) : undefined;
      return {
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        ipAddress: log.ipAddress,
        metadata: log.metadata,
        createdAt: log.createdAt,
        actorId: log.actorId,
        actorEmail: actor?.email ?? null,
        actorName: actor?.name ?? null
      };
    });
  }

  async listUsers(tenantId: string) {
    const users = await this.prisma.user.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        email: true,
        name: true,
        mfaEnabled: true,
        lastLoginAt: true,
        createdAt: true,
        member: { select: { id: true, fullName: true, memberNumber: true } },
        roles: {
          select: {
            orgUnitId: true,
            role: { select: { key: true, name: true } }
          }
        }
      }
    });

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      mfaEnabled: user.mfaEnabled,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      memberName: user.member?.fullName ?? null,
      roles: user.roles.map((userRole) => ({
        key: userRole.role.key,
        name: userRole.role.name,
        orgUnitId: userRole.orgUnitId
      }))
    }));
  }

  async listRoles(tenantId: string) {
    const roles = await this.prisma.role.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      select: {
        key: true,
        name: true,
        description: true,
        _count: { select: { users: true } }
      }
    });

    return roles.map((role) => ({
      key: role.key,
      name: role.name,
      description: role.description,
      userCount: role._count.users
    }));
  }

  async securityOverview(tenantId: string) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [totalUsers, mfaEnabledCount, usersNeverLoggedIn, loginsLast30d, recentAuditCount] = await Promise.all([
      this.prisma.user.count({ where: { tenantId } }),
      this.prisma.user.count({ where: { tenantId, mfaEnabled: true } }),
      this.prisma.user.count({ where: { tenantId, lastLoginAt: null } }),
      this.prisma.user.count({ where: { tenantId, lastLoginAt: { gte: thirtyDaysAgo } } }),
      this.prisma.auditLog.count({ where: { tenantId, createdAt: { gte: thirtyDaysAgo } } })
    ]);

    const mfaAdoptionPct = totalUsers === 0 ? 0 : Math.round((mfaEnabledCount / totalUsers) * 1000) / 10;

    return {
      totalUsers,
      mfaEnabledCount,
      mfaAdoptionPct,
      usersNeverLoggedIn,
      loginsLast30d,
      recentAuditCount
    };
  }
}
