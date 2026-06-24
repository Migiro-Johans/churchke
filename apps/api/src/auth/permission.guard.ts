import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from './rbac';
import { WILDCARD } from './capabilities';

/**
 * Authorizes a request against the caller's effective capabilities (set on the
 * JWT and attached as `request.user` by JwtAuthGuard). Use with
 * `@RequirePermission('giving:write')`. The admin wildcard satisfies any
 * requirement. Handlers without the decorator are left open (same convention as
 * RolesGuard), so this can be adopted controller-by-controller.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!required?.length) return true;
    const user = context.switchToHttp().getRequest<{ user?: { capabilities?: string[] } }>().user;
    const capabilities = user?.capabilities ?? [];
    if (capabilities.includes(WILDCARD)) return true;
    return required.some((permission) => capabilities.includes(permission));
  }
}
