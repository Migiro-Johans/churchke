const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');

const prisma = new PrismaClient();

async function main() {
  const demoPasswordHash = await argon2.hash('ChurchKE123!');

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'nairobi-central' },
    update: {},
    create: {
      name: 'Nairobi Central Church',
      slug: 'nairobi-central',
      region: 'Nairobi'
    }
  });

  const church = await prisma.orgUnit.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'NCC' } },
    update: {},
    create: {
      tenantId: tenant.id,
      level: 'CHURCH',
      code: 'NCC',
      name: 'Nairobi Central Church',
      country: 'Kenya',
      county: 'Nairobi',
      address: 'Nairobi CBD'
    }
  });

  const [treasurerRole, adminRole, memberRole] = await Promise.all([
    prisma.role.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: 'treasurer' } },
      update: {},
      create: {
        tenantId: tenant.id,
        key: 'treasurer',
        name: 'Treasurer',
        permissions: ['giving:write', 'accounting:post', 'reports:read']
      }
    }),
    prisma.role.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: 'church_admin' } },
      update: {},
      create: {
        tenantId: tenant.id,
        key: 'church_admin',
        name: 'Church Admin',
        permissions: ['members:write', 'giving:write', 'reports:read']
      }
    }),
    prisma.role.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: 'member' } },
      update: {},
      create: {
        tenantId: tenant.id,
        key: 'member',
        name: 'Member',
        permissions: ['portal:read']
      }
    })
  ]);

  const [cashAccount, mpesaAccount, titheRevenue, offeringRevenue, buildingRevenue] = await Promise.all([
    prisma.account.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: '1000' } },
      update: {},
      create: { tenantId: tenant.id, code: '1000', name: 'Cash on Hand', type: 'ASSET' }
    }),
    prisma.account.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: '1010' } },
      update: {},
      create: { tenantId: tenant.id, code: '1010', name: 'M-Pesa Clearing', type: 'ASSET' }
    }),
    prisma.account.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: '4000' } },
      update: {},
      create: { tenantId: tenant.id, code: '4000', name: 'Tithe Revenue', type: 'REVENUE' }
    }),
    prisma.account.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: '4010' } },
      update: {},
      create: { tenantId: tenant.id, code: '4010', name: 'Offering Revenue', type: 'REVENUE' }
    }),
    prisma.account.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: '4020' } },
      update: {},
      create: { tenantId: tenant.id, code: '4020', name: 'Building Fund Revenue', type: 'REVENUE' }
    })
  ]);

  const [titheFund, offeringFund, buildingFund] = await Promise.all([
    prisma.fund.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: 'TITHE' } },
      update: {},
      create: { tenantId: tenant.id, code: 'TITHE', name: 'Tithe', restricted: false }
    }),
    prisma.fund.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: 'OFFERING' } },
      update: {},
      create: { tenantId: tenant.id, code: 'OFFERING', name: 'Combined Offering', restricted: false }
    }),
    prisma.fund.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: 'BUILDING' } },
      update: {},
      create: { tenantId: tenant.id, code: 'BUILDING', name: 'Building Fund', restricted: true }
    })
  ]);

  const family = await prisma.family.upsert({
    where: { id: 'seed-family-otieno' },
    update: {},
    create: {
      id: 'seed-family-otieno',
      tenantId: tenant.id,
      name: 'Otieno Family',
      address: 'Nairobi'
    }
  });

  const [mary, daniel] = await Promise.all([
    prisma.member.upsert({
      where: { tenantId_memberNumber: { tenantId: tenant.id, memberNumber: 'MBR-000245' } },
      update: {},
      create: {
        tenantId: tenant.id,
        orgUnitId: church.id,
        familyId: family.id,
        memberNumber: 'MBR-000245',
        fullName: 'Mary Otieno',
        gender: 'FEMALE',
        phone: '+254700000245',
        email: 'mary@example.com',
        skills: ['Finance', 'Choir']
      }
    }),
    prisma.member.upsert({
      where: { tenantId_memberNumber: { tenantId: tenant.id, memberNumber: 'MBR-000246' } },
      update: {},
      create: {
        tenantId: tenant.id,
        orgUnitId: church.id,
        familyId: family.id,
        memberNumber: 'MBR-000246',
        fullName: 'Daniel Otieno',
        gender: 'MALE',
        phone: '+254700000246',
        email: 'daniel@example.com',
        skills: ['Youth Ministry']
      }
    })
  ]);

  const treasurer = await prisma.user.upsert({
    where: { email: 'treasurer@churchke.test' },
    update: { passwordHash: demoPasswordHash },
    create: {
      tenantId: tenant.id,
      memberId: mary.id,
      email: 'treasurer@churchke.test',
      name: 'Mary Otieno',
      passwordHash: demoPasswordHash
    }
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@churchke.test' },
    update: { passwordHash: demoPasswordHash },
    create: {
      tenantId: tenant.id,
      memberId: daniel.id,
      email: 'admin@churchke.test',
      name: 'Daniel Otieno',
      passwordHash: demoPasswordHash
    }
  });

  await Promise.all([
    prisma.userRole.upsert({
      where: { userId_roleId_orgUnitId: { userId: treasurer.id, roleId: treasurerRole.id, orgUnitId: church.id } },
      update: {},
      create: { userId: treasurer.id, roleId: treasurerRole.id, orgUnitId: church.id }
    }),
    prisma.userRole.upsert({
      where: { userId_roleId_orgUnitId: { userId: admin.id, roleId: adminRole.id, orgUnitId: church.id } },
      update: {},
      create: { userId: admin.id, roleId: adminRole.id, orgUnitId: church.id }
    }),
    prisma.userRole.upsert({
      where: { userId_roleId_orgUnitId: { userId: admin.id, roleId: memberRole.id, orgUnitId: church.id } },
      update: {},
      create: { userId: admin.id, roleId: memberRole.id, orgUnitId: church.id }
    })
  ]);

  await prisma.project.upsert({
    where: { id: 'seed-project-sanctuary' },
    update: {},
    create: {
      id: 'seed-project-sanctuary',
      tenantId: tenant.id,
      orgUnitId: church.id,
      name: 'Sanctuary Construction',
      category: 'Capital Project',
      budget: 20000000,
      raised: 12800000,
      spent: 7200000,
      progressPct: 64,
      status: 'ACTIVE'
    }
  });

  await prisma.event.upsert({
    where: { id: 'seed-event-sabbath' },
    update: {},
    create: {
      id: 'seed-event-sabbath',
      tenantId: tenant.id,
      orgUnitId: church.id,
      name: 'Sabbath Worship',
      type: 'Worship',
      startsAt: new Date('2026-06-13T06:00:00.000Z'),
      capacity: 1800
    }
  });

  await Promise.all([
    prisma.contribution.upsert({
      where: { tenantId_receiptNumber: { tenantId: tenant.id, receiptNumber: 'R-20260613-0001' } },
      update: {},
      create: {
        tenantId: tenant.id,
        memberId: mary.id,
        fundId: titheFund.id,
        amount: 185000,
        channel: 'MPESA',
        status: 'RECEIPTED',
        receiptNumber: 'R-20260613-0001',
        externalRef: 'MPESA-SEED-1'
      }
    }),
    prisma.contribution.upsert({
      where: { tenantId_receiptNumber: { tenantId: tenant.id, receiptNumber: 'R-20260613-0002' } },
      update: {},
      create: {
        tenantId: tenant.id,
        memberId: daniel.id,
        fundId: offeringFund.id,
        amount: 42000,
        channel: 'CASH',
        status: 'RECEIPTED',
        receiptNumber: 'R-20260613-0002'
      }
    }),
    prisma.contribution.upsert({
      where: { tenantId_receiptNumber: { tenantId: tenant.id, receiptNumber: 'R-20260613-0003' } },
      update: {},
      create: {
        tenantId: tenant.id,
        fundId: buildingFund.id,
        amount: 76000,
        channel: 'BANK',
        status: 'RECONCILED',
        receiptNumber: 'R-20260613-0003',
        externalRef: 'BANK-SEED-1'
      }
    })
  ]);

  console.info('Seeded ChurchKE demo tenant:', {
    tenantId: tenant.id,
    demoUsers: ['treasurer@churchke.test', 'admin@churchke.test'],
    demoPassword: 'ChurchKE123!',
    defaultAccounts: {
      cash: cashAccount.id,
      mpesa: mpesaAccount.id,
      titheRevenue: titheRevenue.id,
      offeringRevenue: offeringRevenue.id,
      buildingRevenue: buildingRevenue.id
    }
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
