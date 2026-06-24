import { WILDCARD, type Capability } from './capabilities';

/**
 * Anything carrying an effective capability list — i.e. the signed-in user.
 * Kept structural so callers can pass the store's `currentUser` directly.
 */
type CapabilityHolder = { capabilities?: string[] } | null | undefined;

/** True if the holder has the given capability (or the admin wildcard). */
export function can(user: CapabilityHolder, capability: Capability | string): boolean {
  const caps = user?.capabilities;
  if (!caps?.length) return false;
  return caps.includes(WILDCARD) || caps.includes(capability);
}

/** True if the holder has ANY of the given capabilities. */
export function canAny(user: CapabilityHolder, capabilities: readonly (Capability | string)[]): boolean {
  return capabilities.some((capability) => can(user, capability));
}

/**
 * A staff member is anyone holding a capability beyond the baseline member
 * portal. Drives the Executive Dashboard / staff-nav gate: plain members
 * (portal:read only) get My Portal instead.
 */
export function isStaff(user: CapabilityHolder): boolean {
  return Boolean(user?.capabilities?.some((capability) => capability !== 'portal:read'));
}
