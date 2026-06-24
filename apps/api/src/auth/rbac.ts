import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

// Capability-based authorization (preferred over role keys going forward).
// Gate a handler with @RequirePermission('giving:write') and the PermissionGuard
// checks the caller's effective capabilities (see auth/capabilities.ts).
export const PERMISSIONS_KEY = 'permissions';
export const RequirePermission = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export const RolesCatalog = {
  PLATFORM_ADMIN: 'platform_admin',
  DIVISION_ADMIN: 'division_admin',
  UNION_ADMIN: 'union_admin',
  CONFERENCE_ADMIN: 'conference_admin',
  DISTRICT_PASTOR: 'district_pastor',
  CHURCH_ADMIN: 'church_admin',
  TREASURER: 'treasurer',
  DEPARTMENT_LEADER: 'department_leader',
  MEMBER: 'member',
  AUDITOR: 'auditor'
} as const;
