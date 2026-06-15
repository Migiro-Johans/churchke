import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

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
