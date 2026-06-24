/**
 * Capability catalog (frontend mirror of apps/api/src/auth/capabilities.ts).
 *
 * The whole UI gates on these capability strings — which sections appear in the
 * nav, which buttons render — resolved from the signed-in user's roles. Roles
 * are just named bundles of capabilities, authored per tenant, so changing a
 * role's bundle re-shapes every holder's interface with no code change.
 */
export const CAPABILITIES = [
  'members:read',
  'members:write',
  'giving:write',
  'accounting:post',
  'accounting:read',
  'reports:read',
  'events:write',
  'attendance:record',
  'communications:write',
  'departments:write',
  'departments:admin',
  'groups:write',
  'projects:write',
  'requests:manage',
  'forms:write',
  'workflows:write',
  'admin:view',
  'portal:read'
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/** Wildcard held by platform admins — grants every capability. */
export const WILDCARD = 'admin:all';
