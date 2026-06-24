import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../common/prisma.service';
import { resolveCapabilities } from './capabilities';

@Injectable()
export class AuthService {
  private static readonly MFA_CHALLENGE_TYP = ['mfa', 'challenge'].join('_');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  /**
   * Demo login is COMPLETELY disabled unless both:
   *   NODE_ENV !== 'production' AND ENABLE_DEMO_LOGIN === 'true'.
   * When disabled we throw NotFoundException so the endpoint is invisible in prod.
   */
  private isDemoLoginEnabled(): boolean {
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    const enableDemo = this.config.get<string>('ENABLE_DEMO_LOGIN') ?? process.env.ENABLE_DEMO_LOGIN;
    return nodeEnv !== 'production' && enableDemo === 'true';
  }

  isDemoLoginAvailable(): boolean {
    return this.isDemoLoginEnabled();
  }

  async issueDemoToken(email: string) {
    if (!this.isDemoLoginEnabled()) {
      throw new NotFoundException();
    }
    const user = await this.findUserForToken(email);
    await this.markLoggedIn(user.id);
    return this.issueToken(user);
  }

  async login(email: string, password: string) {
    const user = await this.findUserForToken(email);
    if (!user.passwordHash) throw new UnauthorizedException('Password login is not enabled for this user');
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Invalid email or password');

    if (user.mfaEnabled) {
      return this.issueMfaChallenge(user.id);
    }

    await this.markLoggedIn(user.id);
    return this.issueToken(user);
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        tenant: { select: { id: true, name: true, slug: true, denomination: true, worshipDay: true } },
        roles: {
          include: {
            role: { select: { key: true, name: true, permissions: true } }
          }
        },
        member: { select: { id: true, memberNumber: true, fullName: true } }
      }
    });
    if (!user) throw new UnauthorizedException('User not found');
    // The tenant's configurable org hierarchy (denomination-agnostic), ordered
    // broadest-first, so the UI can render the org path for any tradition.
    const orgLevels = await this.prisma.orgLevelDefinition.findMany({
      where: { tenantId: user.tenantId },
      orderBy: { rank: 'asc' },
      select: { key: true, name: true, rank: true }
    });
    // Configurable membership statuses for this tenant's tradition, so the UI
    // can populate status pickers and colour tags without a hardcoded enum.
    const memberStatuses = await this.prisma.memberStatusDefinition.findMany({
      where: { tenantId: user.tenantId },
      orderBy: { rank: 'asc' },
      select: { key: true, name: true, color: true, countsAsActive: true }
    });
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      tenant: { ...user.tenant, orgLevels, memberStatuses },
      roles: user.roles.map((userRole) => userRole.role.key),
      roleNames: user.roles.map((userRole) => userRole.role.name),
      // Effective capability union across all assigned roles — the UI gates on
      // these, not on the role keys above.
      capabilities: resolveCapabilities(user.roles.map((userRole) => userRole.role)),
      member: user.member,
      mfaEnabled: user.mfaEnabled,
      lastLoginAt: user.lastLoginAt
    };
  }

  private async findUserForToken(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } }
    });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  private async issueToken(user: Awaited<ReturnType<AuthService['findUserForToken']>>) {
    return {
      accessToken: await this.jwt.signAsync({
        sub: user.id,
        email: user.email,
        tenantId: user.tenantId,
        roles: user.roles.map((userRole) => userRole.role.key),
        capabilities: resolveCapabilities(user.roles.map((userRole) => userRole.role))
      }),
      mfaRequired: false as const
    };
  }

  private async markLoggedIn(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() }
    });
  }

  private async issueMfaChallenge(userId: string) {
    const mfaToken = await this.jwt.signAsync(
      { sub: userId, typ: AuthService.MFA_CHALLENGE_TYP },
      { expiresIn: '5m' }
    );
    return { mfaRequired: true as const, mfaToken };
  }

  async verifyMfa(mfaToken: string, code: string) {
    let payload: { sub?: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync(mfaToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired MFA challenge');
    }
    if (payload.typ !== AuthService.MFA_CHALLENGE_TYP || !payload.sub) {
      throw new UnauthorizedException('Invalid MFA challenge');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { roles: { include: { role: true } } }
    });
    if (!user) throw new UnauthorizedException('User not found');
    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new UnauthorizedException('MFA is not enabled for this user');
    }

    if (!this.verifyTotp(user.mfaSecret, code)) {
      throw new UnauthorizedException('Invalid verification code');
    }

    await this.markLoggedIn(user.id);
    return this.issueToken(user);
  }

  /**
   * RFC-6238 TOTP verification (HMAC-SHA1, 30s step, 6 digits) with +/-1 step
   * skew. otplib is not present in node_modules, so this is implemented inline
   * using Node's crypto. The secret is treated as a base32-encoded string.
   */
  private verifyTotp(secret: string, code: string): boolean {
    const trimmed = (code ?? '').trim();
    if (!/^\d{6}$/.test(trimmed)) return false;

    const key = this.base32Decode(secret);
    if (key.length === 0) return false;

    const step = 30;
    const counter = Math.floor(Date.now() / 1000 / step);
    for (let skew = -1; skew <= 1; skew += 1) {
      if (this.hotp(key, counter + skew) === trimmed) {
        return true;
      }
    }
    return false;
  }

  private hotp(key: Buffer, counter: number): string {
    const buf = Buffer.alloc(8);
    buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
    buf.writeUInt32BE(counter >>> 0, 4);

    const digest = createHmac('sha1', key).update(buf).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const binary =
      ((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff);
    return (binary % 1_000_000).toString().padStart(6, '0');
  }

  private base32Decode(input: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const cleaned = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
    let bits = 0;
    let value = 0;
    const output: number[] = [];
    for (const char of cleaned) {
      const idx = alphabet.indexOf(char);
      if (idx === -1) return Buffer.alloc(0);
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        output.push((value >>> bits) & 0xff);
      }
    }
    return Buffer.from(output);
  }
}
