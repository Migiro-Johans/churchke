import { api } from '@/lib/api';

/** Aggregate security posture for the tenant. */
export type SecurityOverview = {
  totalUsers: number;
  mfaEnabledCount: number;
  mfaAdoptionPct: number;
  usersNeverLoggedIn: number;
  loginsLast30d: number;
  recentAuditCount: number;
};

/** A role assigned to a user (scoped to an org unit). */
export type AdminUserRole = {
  key: string;
  name: string;
  orgUnitId: string | null;
};

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  memberName: string | null;
  roles: AdminUserRole[];
};

export type AdminRole = {
  key: string;
  name: string;
  description: string | null;
  userCount: number;
};

export type AuditLogRecord = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  metadata: unknown;
  createdAt: string;
  actorId: string | null;
  actorEmail: string | null;
  actorName: string | null;
};

/** Optional filters for the audit trail query. */
export type AuditLogFilters = {
  take?: number;
  action?: string;
  entity?: string;
};

export async function loadSecurityOverview(): Promise<SecurityOverview> {
  const { data } = await api.get<SecurityOverview>('/admin/security-overview');
  return data;
}

export async function loadUsers(): Promise<AdminUser[]> {
  const { data } = await api.get<AdminUser[]>('/admin/users');
  return data;
}

export async function loadRoles(): Promise<AdminRole[]> {
  const { data } = await api.get<AdminRole[]>('/admin/roles');
  return data;
}

export async function loadAuditLogs(filters: AuditLogFilters = {}): Promise<AuditLogRecord[]> {
  const { data } = await api.get<AuditLogRecord[]>('/admin/audit-logs', {
    params: {
      take: filters.take ?? 50,
      action: filters.action || undefined,
      entity: filters.entity || undefined
    }
  });
  return data;
}
