export const Permissions = {
  MANAGE_GIVING: ['treasurer', 'church_admin'],
  MANAGE_MEMBERS: ['church_admin'],
  POST_ACCOUNTING: ['treasurer', 'church_admin', 'auditor']
} as const;

export function hasAnyRole(userRoles: string[] | undefined, allowedRoles: readonly string[]) {
  return Boolean(userRoles?.some((role) => allowedRoles.includes(role)));
}
