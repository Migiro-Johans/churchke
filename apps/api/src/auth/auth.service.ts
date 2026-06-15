import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async issueDemoToken(email: string) {
    const user = await this.findUserForToken(email);
    return this.issueToken(user);
  }

  async login(email: string, password: string) {
    const user = await this.findUserForToken(email);
    if (!user.passwordHash) throw new UnauthorizedException('Password login is not enabled for this user');
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Invalid email or password');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return this.issueToken(user);
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        tenant: { select: { id: true, name: true, slug: true } },
        roles: {
          include: {
            role: { select: { key: true, name: true } }
          }
        },
        member: { select: { id: true, memberNumber: true, fullName: true } }
      }
    });
    if (!user) throw new UnauthorizedException('User not found');
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      tenant: user.tenant,
      roles: user.roles.map((userRole) => userRole.role.key),
      roleNames: user.roles.map((userRole) => userRole.role.name),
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
        roles: user.roles.map((userRole) => userRole.role.key)
      }),
      mfaRequired: user.mfaEnabled
    };
  }
}
