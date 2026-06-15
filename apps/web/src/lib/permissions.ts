export const Permissions = {
  MANAGE_GIVING: ['treasurer', 'church_admin'],
  MANAGE_MEMBERS: ['church_admin'],
  POST_ACCOUNTING: ['treasurer', 'church_admin', 'auditor'],
  MANAGE_PROJECTS: ['church_admin', 'treasurer', 'department_leader', 'platform_admin'],
  MANAGE_COMMUNICATIONS: ['church_admin', 'district_pastor', 'department_leader', 'platform_admin'],
  MANAGE_DEPARTMENTS: ['church_admin', 'platform_admin'],
  MANAGE_EVENTS: ['church_admin', 'district_pastor', 'department_leader', 'platform_admin'],
  VIEW_ADMIN: ['church_admin', 'platform_admin', 'auditor']
} as const;

export function hasAnyRole(userRoles: string[] | undefined, allowedRoles: readonly string[]) {
  return Boolean(userRoles?.some((role) => allowedRoles.includes(role)));
}
