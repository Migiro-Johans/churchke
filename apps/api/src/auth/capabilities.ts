/**
 * Capability catalog — the single, denomination-agnostic vocabulary the whole
 * app gates on. Roles are just named bundles of these capabilities (authored
 * per tenant in the `Role.permissions` JSON column; seeded from the presets in
 * `prisma/denominations.js`).
 *
 * The frontend mirrors this list in `apps/web/src/lib/capabilities.ts`. Keep the
 * two in sync when adding a capability.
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

/**
 * Wildcard capability held by platform administrators. It grants every
 * capability — including ones added in future — without touching the role
 * bundle, so the very top of the org tree never gets locked out by an omission.
 */
export const WILDCARD = 'admin:all';

/**
 * Expand a raw permission bundle (which may contain {@link WILDCARD}) into the
 * concrete, de-duplicated set of capabilities the holder effectively has. The
 * wildcard is preserved alongside the expansion so downstream guards can still
 * short-circuit on it.
 */
export function expandCapabilities(raw: readonly string[]): string[] {
  const set = new Set<string>();
  for (const perm of raw) {
    if (perm === WILDCARD) {
      for (const cap of CAPABILITIES) set.add(cap);
      set.add(WILDCARD);
    } else {
      set.add(perm);
    }
  }
  return [...set];
}

/**
 * Resolve a user's effective capabilities from their assigned roles. Each role
 * carries a `permissions` JSON array; the result is the expanded union.
 */
export function resolveCapabilities(roles: Array<{ permissions: unknown }>): string[] {
  const raw: string[] = [];
  for (const role of roles) {
    if (Array.isArray(role.permissions)) {
      for (const perm of role.permissions) {
        if (typeof perm === 'string') raw.push(perm);
      }
    }
  }
  return expandCapabilities(raw);
}
