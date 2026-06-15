import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { CreateMemberDto } from './dto';

@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrgUnits(tenantId: string) {
    return this.prisma.orgUnit.findMany({
      where: { tenantId },
      select: {
        id: true,
        code: true,
        name: true,
        level: true
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }]
    });
  }

  async listMembers(tenantId: string, search?: string, take = 50) {
    return this.prisma.member.findMany({
      where: {
        tenantId,
        OR: search
          ? [
              { memberNumber: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } }
            ]
          : undefined
      },
      include: {
        orgUnit: { select: { code: true, name: true, level: true } },
        family: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 100)
    });
  }

  async createMember(tenantId: string, input: CreateMemberDto) {
    const orgUnit = await this.prisma.orgUnit.findFirst({
      where: { id: input.orgUnitId, tenantId }
    });
    if (!orgUnit) throw new NotFoundException('Organization unit not found');

    const existing = await this.prisma.member.findUnique({
      where: { tenantId_memberNumber: { tenantId, memberNumber: input.memberNumber } }
    });
    if (existing) throw new BadRequestException('Member number already exists');

    return this.prisma.member.create({
      data: {
        tenantId,
        orgUnitId: input.orgUnitId,
        memberNumber: input.memberNumber,
        fullName: input.fullName,
        gender: input.gender,
        phone: input.phone,
        email: input.email,
        occupation: input.occupation,
        address: input.address,
        emergencyContact: input.emergencyContact,
        status: input.status,
        skills: []
      },
      include: {
        orgUnit: { select: { code: true, name: true, level: true } },
        family: { select: { name: true } }
      }
    });
  }
}
