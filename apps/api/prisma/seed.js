const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');
const { DENOMINATIONS } = require('./denominations');

const prisma = new PrismaClient();

async function main() {
  const demoPasswordHash = await argon2.hash('ChurchKE123!');

  // The demo tenant is a Seventh-day Adventist church; swap this key to seed a
  // different tradition (see prisma/denominations.js for the full list).
  const denominationKey = 'sda';
  const preset = DENOMINATIONS[denominationKey];

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'nairobi-central' },
    update: { denomination: denominationKey, worshipDay: preset.worshipDay },
    create: {
      name: 'Nairobi Central Church',
      slug: 'nairobi-central',
      region: 'Nairobi',
      denomination: denominationKey,
      worshipDay: preset.worshipDay
    }
  });

  // Provision this tenant's configurable org-hierarchy labels from the preset.
  for (const level of preset.orgLevels) {
    await prisma.orgLevelDefinition.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: level.key } },
      update: { name: level.name, rank: level.rank },
      create: { tenantId: tenant.id, key: level.key, name: level.name, rank: level.rank }
    });
  }

  // Provision this tenant's configurable membership statuses/stages.
  for (const s of preset.memberStatuses) {
    await prisma.memberStatusDefinition.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: s.key } },
      update: { name: s.name, rank: s.rank, color: s.color, countsAsActive: s.countsAsActive },
      create: {
        tenantId: tenant.id,
        key: s.key,
        name: s.name,
        rank: s.rank,
        color: s.color,
        countsAsActive: s.countsAsActive
      }
    });
  }

  // The local congregation sits at the deepest org level for this denomination.
  const localLevel = preset.orgLevels[preset.orgLevels.length - 1].key;
  const church = await prisma.orgUnit.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'NCC' } },
    update: { level: localLevel },
    create: {
      tenantId: tenant.id,
      level: localLevel,
      code: 'NCC',
      name: 'Nairobi Central Church',
      country: 'Kenya',
      county: 'Nairobi',
      address: 'Nairobi CBD'
    }
  });

  // Seed every role the preset defines (stable keys, denomination-specific
  // display names) so authorization works for any tradition.
  for (const role of preset.roles) {
    await prisma.role.upsert({
      where: { tenantId_key: { tenantId: tenant.id, key: role.key } },
      update: { name: role.name, permissions: role.permissions },
      create: { tenantId: tenant.id, key: role.key, name: role.name, permissions: role.permissions }
    });
  }
  const [treasurerRole, adminRole, memberRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { tenantId_key: { tenantId: tenant.id, key: 'treasurer' } } }),
    prisma.role.findUniqueOrThrow({ where: { tenantId_key: { tenantId: tenant.id, key: 'church_admin' } } }),
    prisma.role.findUniqueOrThrow({ where: { tenantId_key: { tenantId: tenant.id, key: 'member' } } })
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

  // Default giving categories come from the denomination preset. The first
  // three (primary regular gift, secondary, restricted building fund) drive the
  // demo contributions below, so this stays portable across traditions.
  const seededFunds = [];
  for (const fund of preset.funds) {
    seededFunds.push(
      await prisma.fund.upsert({
        where: { tenantId_code: { tenantId: tenant.id, code: fund.code } },
        update: { name: fund.name, restricted: fund.restricted },
        create: { tenantId: tenant.id, code: fund.code, name: fund.name, restricted: fund.restricted }
      })
    );
  }
  const [titheFund, offeringFund, buildingFund] = seededFunds;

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

  // Additional members so departments/projects/pastoral requests have varied people.
  // All members carry email + phone (needed for receipt + communication sending).
  const [grace, peter, esther] = await Promise.all([
    prisma.member.upsert({
      where: { tenantId_memberNumber: { tenantId: tenant.id, memberNumber: 'MBR-000247' } },
      update: {},
      create: {
        tenantId: tenant.id,
        orgUnitId: church.id,
        memberNumber: 'MBR-000247',
        fullName: 'Grace Wanjiru',
        gender: 'FEMALE',
        phone: '+254700000247',
        email: 'grace@example.com',
        skills: ['Worship', 'Music']
      }
    }),
    prisma.member.upsert({
      where: { tenantId_memberNumber: { tenantId: tenant.id, memberNumber: 'MBR-000248' } },
      update: {},
      create: {
        tenantId: tenant.id,
        orgUnitId: church.id,
        memberNumber: 'MBR-000248',
        fullName: 'Peter Kamau',
        gender: 'MALE',
        phone: '+254700000248',
        email: 'peter@example.com',
        skills: ['Outreach', 'Logistics']
      }
    }),
    prisma.member.upsert({
      where: { tenantId_memberNumber: { tenantId: tenant.id, memberNumber: 'MBR-000249' } },
      update: {},
      create: {
        tenantId: tenant.id,
        orgUnitId: church.id,
        memberNumber: 'MBR-000249',
        fullName: 'Esther Achieng',
        gender: 'FEMALE',
        phone: '+254700000249',
        email: 'esther@example.com',
        skills: ['Children Ministry']
      }
    })
  ]);

  // Ensure pre-existing seed members also have email + phone populated.
  await Promise.all([
    prisma.member.update({
      where: { id: mary.id },
      data: { phone: '+254700000245', email: 'mary@example.com' }
    }),
    prisma.member.update({
      where: { id: daniel.id },
      data: { phone: '+254700000246', email: 'daniel@example.com' }
    })
  ]);

  // Member self-service demo login: a member-linked user with only the `member`
  // role, so the My Portal experience can be exercised end-to-end.
  const memberUser = await prisma.user.upsert({
    where: { email: 'member@churchke.test' },
    update: { passwordHash: demoPasswordHash, memberId: grace.id },
    create: {
      tenantId: tenant.id,
      memberId: grace.id,
      email: 'member@churchke.test',
      name: 'Grace Wanjiru',
      passwordHash: demoPasswordHash
    }
  });

  await prisma.userRole.upsert({
    where: { userId_roleId_orgUnitId: { userId: memberUser.id, roleId: memberRole.id, orgUnitId: church.id } },
    update: {},
    create: { userId: memberUser.id, roleId: memberRole.id, orgUnitId: church.id }
  });

  // Grace's own giving, so the portal "My Giving" (and receipt send) has data.
  await Promise.all([
    prisma.contribution.upsert({
      where: { tenantId_receiptNumber: { tenantId: tenant.id, receiptNumber: 'R-20260613-0004' } },
      update: {},
      create: {
        tenantId: tenant.id,
        memberId: grace.id,
        fundId: titheFund.id,
        amount: 32000,
        channel: 'MPESA',
        status: 'RECEIPTED',
        receiptNumber: 'R-20260613-0004',
        externalRef: 'MPESA-SEED-GRACE-1'
      }
    }),
    prisma.contribution.upsert({
      where: { tenantId_receiptNumber: { tenantId: tenant.id, receiptNumber: 'R-20260613-0005' } },
      update: {},
      create: {
        tenantId: tenant.id,
        memberId: grace.id,
        fundId: offeringFund.id,
        amount: 5000,
        channel: 'CASH',
        status: 'RECEIPTED',
        receiptNumber: 'R-20260613-0005'
      }
    })
  ]);

  // Departments (with budget, objectives, leaderId pointing at a seeded member).
  const [youthDept, choirDept, outreachDept, childrenDept] = await Promise.all([
    prisma.department.upsert({
      where: { id: 'seed-dept-youth' },
      update: { leaderId: daniel.id },
      create: {
        id: 'seed-dept-youth',
        tenantId: tenant.id,
        orgUnitId: church.id,
        leaderId: daniel.id,
        name: 'Youth Ministry',
        objectives: ['Disciple young members', 'Run quarterly youth camps'],
        budget: 450000
      }
    }),
    prisma.department.upsert({
      where: { id: 'seed-dept-choir' },
      update: { leaderId: grace.id },
      create: {
        id: 'seed-dept-choir',
        tenantId: tenant.id,
        orgUnitId: church.id,
        leaderId: grace.id,
        name: 'Choir & Music',
        objectives: ['Lead Sabbath worship', 'Train new vocalists'],
        budget: 320000
      }
    }),
    prisma.department.upsert({
      where: { id: 'seed-dept-outreach' },
      update: { leaderId: peter.id },
      create: {
        id: 'seed-dept-outreach',
        tenantId: tenant.id,
        orgUnitId: church.id,
        leaderId: peter.id,
        name: 'Community Outreach',
        objectives: ['Monthly community service', 'Evangelism campaigns'],
        budget: 600000
      }
    }),
    prisma.department.upsert({
      where: { id: 'seed-dept-children' },
      update: { leaderId: esther.id },
      create: {
        id: 'seed-dept-children',
        tenantId: tenant.id,
        orgUnitId: church.id,
        leaderId: esther.id,
        name: "Children's Ministry",
        objectives: ['Sabbath school', 'Vacation Bible School'],
        budget: 280000
      }
    })
  ]);

  // Department members (varied DeptRole). Idempotent via @@unique([departmentId, memberId]).
  await Promise.all([
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: youthDept.id, memberId: daniel.id } },
      update: {},
      create: { departmentId: youthDept.id, memberId: daniel.id, role: 'LEADER' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: youthDept.id, memberId: peter.id } },
      update: {},
      create: { departmentId: youthDept.id, memberId: peter.id, role: 'ASSISTANT' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: youthDept.id, memberId: esther.id } },
      update: {},
      create: { departmentId: youthDept.id, memberId: esther.id, role: 'MEMBER' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: choirDept.id, memberId: grace.id } },
      update: {},
      create: { departmentId: choirDept.id, memberId: grace.id, role: 'LEADER' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: choirDept.id, memberId: mary.id } },
      update: {},
      create: { departmentId: choirDept.id, memberId: mary.id, role: 'MEMBER' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: outreachDept.id, memberId: peter.id } },
      update: {},
      create: { departmentId: outreachDept.id, memberId: peter.id, role: 'LEADER' }
    }),
    prisma.departmentMember.upsert({
      where: { departmentId_memberId: { departmentId: childrenDept.id, memberId: esther.id } },
      update: {},
      create: { departmentId: childrenDept.id, memberId: esther.id, role: 'LEADER' }
    })
  ]);

  // Small groups / fellowship groups (distinct from departments).
  const cellGroup = await prisma.group.upsert({
    where: { id: 'seed-group-bethel-cell' },
    update: {},
    create: {
      id: 'seed-group-bethel-cell',
      tenantId: tenant.id,
      orgUnitId: church.id,
      leaderId: peter.id,
      name: 'Bethel Cell Group',
      type: 'CELL',
      description: 'Midweek home fellowship for the Bethel zone.',
      meetingDay: 'WEDNESDAY',
      meetingTime: '18:30',
      location: 'Bethel Estate, House 12'
    }
  });
  const bibleStudy = await prisma.group.upsert({
    where: { id: 'seed-group-youth-bible-study' },
    update: {},
    create: {
      id: 'seed-group-youth-bible-study',
      tenantId: tenant.id,
      orgUnitId: church.id,
      leaderId: daniel.id,
      name: 'Youth Bible Study',
      type: 'BIBLE_STUDY',
      description: 'Friday evening study for young adults.',
      meetingDay: 'FRIDAY',
      meetingTime: '17:00',
      location: 'Fellowship Hall'
    }
  });
  await Promise.all([
    prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId: cellGroup.id, memberId: peter.id } },
      update: {},
      create: { groupId: cellGroup.id, memberId: peter.id, role: 'LEADER' }
    }),
    prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId: cellGroup.id, memberId: mary.id } },
      update: {},
      create: { groupId: cellGroup.id, memberId: mary.id, role: 'MEMBER' }
    }),
    prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId: cellGroup.id, memberId: grace.id } },
      update: {},
      create: { groupId: cellGroup.id, memberId: grace.id, role: 'MEMBER' }
    }),
    prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId: bibleStudy.id, memberId: daniel.id } },
      update: {},
      create: { groupId: bibleStudy.id, memberId: daniel.id, role: 'LEADER' }
    }),
    prisma.groupMember.upsert({
      where: { groupId_memberId: { groupId: bibleStudy.id, memberId: esther.id } },
      update: {},
      create: { groupId: bibleStudy.id, memberId: esther.id, role: 'MEMBER' }
    })
  ]);

  // A demo recurring gift for the portal member (Grace), due next month.
  await prisma.recurringGift.upsert({
    where: { id: 'seed-recurring-grace-tithe' },
    update: {},
    create: {
      id: 'seed-recurring-grace-tithe',
      tenantId: tenant.id,
      memberId: grace.id,
      fundId: titheFund.id,
      amount: 50000,
      channel: 'MPESA',
      frequency: 'MONTHLY',
      status: 'ACTIVE',
      startDate: new Date('2026-06-01T00:00:00.000Z'),
      nextRunDate: new Date('2026-07-01T00:00:00.000Z')
    }
  });

  // Department activities (churchYear 2026, mix of budgeted/actual).
  await Promise.all([
    prisma.departmentActivity.upsert({
      where: { id: 'seed-deptact-youth-camp' },
      update: {},
      create: {
        id: 'seed-deptact-youth-camp',
        tenantId: tenant.id,
        departmentId: youthDept.id,
        title: 'Annual Youth Camp',
        description: 'Three-day spiritual retreat for the youth.',
        churchYear: 2026,
        activityDate: new Date('2026-08-15T07:00:00.000Z'),
        status: 'SCHEDULED',
        budgetedAmount: 200000,
        actualAmount: 0
      }
    }),
    prisma.departmentActivity.upsert({
      where: { id: 'seed-deptact-youth-sports' },
      update: {},
      create: {
        id: 'seed-deptact-youth-sports',
        tenantId: tenant.id,
        departmentId: youthDept.id,
        title: 'Youth Sports Day',
        churchYear: 2026,
        activityDate: new Date('2026-04-12T08:00:00.000Z'),
        status: 'COMPLETED',
        budgetedAmount: 60000,
        actualAmount: 54500
      }
    }),
    prisma.departmentActivity.upsert({
      where: { id: 'seed-deptact-choir-concert' },
      update: {},
      create: {
        id: 'seed-deptact-choir-concert',
        tenantId: tenant.id,
        departmentId: choirDept.id,
        title: 'Easter Choir Concert',
        churchYear: 2026,
        activityDate: new Date('2026-04-05T15:00:00.000Z'),
        status: 'COMPLETED',
        budgetedAmount: 90000,
        actualAmount: 88000
      }
    }),
    prisma.departmentActivity.upsert({
      where: { id: 'seed-deptact-outreach-medical' },
      update: {},
      create: {
        id: 'seed-deptact-outreach-medical',
        tenantId: tenant.id,
        departmentId: outreachDept.id,
        title: 'Free Medical Camp',
        description: 'Community medical camp with partner hospital.',
        churchYear: 2026,
        activityDate: new Date('2026-09-20T06:30:00.000Z'),
        status: 'REQUESTED',
        budgetedAmount: 250000,
        actualAmount: 0
      }
    }),
    prisma.departmentActivity.upsert({
      where: { id: 'seed-deptact-children-vbs' },
      update: {},
      create: {
        id: 'seed-deptact-children-vbs',
        tenantId: tenant.id,
        departmentId: childrenDept.id,
        title: 'Vacation Bible School',
        churchYear: 2026,
        activityDate: new Date('2026-12-05T08:00:00.000Z'),
        status: 'SCHEDULED',
        budgetedAmount: 120000,
        actualAmount: 15000
      }
    })
  ]);

  // Additional projects (beyond the seeded sanctuary project) with milestones/pledges/tasks.
  const [borehole, busFund] = await Promise.all([
    prisma.project.upsert({
      where: { id: 'seed-project-borehole' },
      update: {},
      create: {
        id: 'seed-project-borehole',
        tenantId: tenant.id,
        orgUnitId: church.id,
        name: 'Community Borehole',
        category: 'Community Project',
        budget: 3500000,
        raised: 1400000,
        spent: 900000,
        progressPct: 40,
        status: 'ACTIVE',
        startDate: new Date('2026-02-01T00:00:00.000Z')
      }
    }),
    prisma.project.upsert({
      where: { id: 'seed-project-bus' },
      update: {},
      create: {
        id: 'seed-project-bus',
        tenantId: tenant.id,
        orgUnitId: church.id,
        name: 'Church Bus Fund',
        category: 'Transport',
        budget: 6000000,
        raised: 800000,
        spent: 0,
        progressPct: 13,
        status: 'PLANNED',
        startDate: new Date('2026-05-01T00:00:00.000Z')
      }
    })
  ]);

  // Milestones for the new projects.
  await Promise.all([
    prisma.milestone.upsert({
      where: { id: 'seed-ms-borehole-survey' },
      update: {},
      create: { id: 'seed-ms-borehole-survey', projectId: borehole.id, name: 'Hydro survey complete', dueDate: new Date('2026-03-15T00:00:00.000Z'), completed: true }
    }),
    prisma.milestone.upsert({
      where: { id: 'seed-ms-borehole-drill' },
      update: {},
      create: { id: 'seed-ms-borehole-drill', projectId: borehole.id, name: 'Drilling started', dueDate: new Date('2026-07-01T00:00:00.000Z'), completed: false }
    }),
    prisma.milestone.upsert({
      where: { id: 'seed-ms-bus-quote' },
      update: {},
      create: { id: 'seed-ms-bus-quote', projectId: busFund.id, name: 'Dealer quotes secured', dueDate: new Date('2026-06-30T00:00:00.000Z'), completed: false }
    })
  ]);

  // Pledges for the new projects.
  await Promise.all([
    prisma.pledge.upsert({
      where: { id: 'seed-pledge-borehole-mary' },
      update: {},
      create: { id: 'seed-pledge-borehole-mary', tenantId: tenant.id, projectId: borehole.id, memberId: mary.id, fundId: buildingFund.id, amount: 100000, fulfilled: 60000, dueDate: new Date('2026-09-01T00:00:00.000Z') }
    }),
    prisma.pledge.upsert({
      where: { id: 'seed-pledge-borehole-peter' },
      update: {},
      create: { id: 'seed-pledge-borehole-peter', tenantId: tenant.id, projectId: borehole.id, memberId: peter.id, amount: 50000, fulfilled: 50000 }
    }),
    prisma.pledge.upsert({
      where: { id: 'seed-pledge-bus-daniel' },
      update: {},
      create: { id: 'seed-pledge-bus-daniel', tenantId: tenant.id, projectId: busFund.id, memberId: daniel.id, amount: 200000, fulfilled: 25000, dueDate: new Date('2026-12-01T00:00:00.000Z') }
    })
  ]);

  // Project tasks (varied TaskStatus + assignee).
  await Promise.all([
    prisma.projectTask.upsert({
      where: { id: 'seed-task-borehole-permit' },
      update: {},
      create: { id: 'seed-task-borehole-permit', tenantId: tenant.id, projectId: borehole.id, title: 'Obtain drilling permit', description: 'Apply with WRA.', status: 'DONE', assigneeMemberId: peter.id, dueDate: new Date('2026-03-01T00:00:00.000Z') }
    }),
    prisma.projectTask.upsert({
      where: { id: 'seed-task-borehole-contractor' },
      update: {},
      create: { id: 'seed-task-borehole-contractor', tenantId: tenant.id, projectId: borehole.id, title: 'Shortlist drilling contractor', status: 'IN_PROGRESS', assigneeMemberId: daniel.id, dueDate: new Date('2026-06-25T00:00:00.000Z') }
    }),
    prisma.projectTask.upsert({
      where: { id: 'seed-task-borehole-fundraise' },
      update: {},
      create: { id: 'seed-task-borehole-fundraise', tenantId: tenant.id, projectId: borehole.id, title: 'Launch fundraising drive', status: 'BLOCKED', assigneeMemberId: mary.id }
    }),
    prisma.projectTask.upsert({
      where: { id: 'seed-task-bus-committee' },
      update: {},
      create: { id: 'seed-task-bus-committee', tenantId: tenant.id, projectId: busFund.id, title: 'Form bus committee', status: 'TODO', assigneeMemberId: grace.id, dueDate: new Date('2026-07-15T00:00:00.000Z') }
    }),
    prisma.projectTask.upsert({
      where: { id: 'seed-task-bus-quotes' },
      update: {},
      create: { id: 'seed-task-bus-quotes', tenantId: tenant.id, projectId: busFund.id, title: 'Collect dealer quotations', status: 'TODO' }
    })
  ]);

  // Events (mix past/upcoming). The seeded Sabbath Worship event already exists above.
  const [youthMeeting, choirPractice, pastUthMeeting, harvestEvent] = await Promise.all([
    prisma.event.upsert({
      where: { id: 'seed-event-youth-meeting' },
      update: {},
      create: {
        id: 'seed-event-youth-meeting',
        tenantId: tenant.id,
        orgUnitId: church.id,
        departmentId: youthDept.id,
        name: 'Youth Meeting',
        type: 'Youth Meeting',
        startsAt: new Date('2026-06-20T15:00:00.000Z'),
        capacity: 200
      }
    }),
    prisma.event.upsert({
      where: { id: 'seed-event-choir-practice' },
      update: {},
      create: {
        id: 'seed-event-choir-practice',
        tenantId: tenant.id,
        orgUnitId: church.id,
        departmentId: choirDept.id,
        name: 'Choir Practice',
        type: 'Choir Practice',
        startsAt: new Date('2026-06-18T16:00:00.000Z'),
        capacity: 60
      }
    }),
    prisma.event.upsert({
      where: { id: 'seed-event-past-youth' },
      update: {},
      create: {
        id: 'seed-event-past-youth',
        tenantId: tenant.id,
        orgUnitId: church.id,
        departmentId: youthDept.id,
        name: 'Youth Meeting (May)',
        type: 'Youth Meeting',
        startsAt: new Date('2026-05-16T15:00:00.000Z'),
        capacity: 200
      }
    }),
    prisma.event.upsert({
      where: { id: 'seed-event-harvest' },
      update: {},
      create: {
        id: 'seed-event-harvest',
        tenantId: tenant.id,
        orgUnitId: church.id,
        name: 'Harvest Thanksgiving',
        type: 'Sabbath Service',
        startsAt: new Date('2026-07-25T06:00:00.000Z'),
        capacity: 2000
      }
    })
  ]);

  // Attendance records against past/seeded events.
  await Promise.all([
    prisma.attendanceRecord.upsert({
      where: { id: 'seed-att-sabbath-mary' },
      update: {},
      create: { id: 'seed-att-sabbath-mary', tenantId: tenant.id, eventId: 'seed-event-sabbath', memberId: mary.id, method: 'QR' }
    }),
    prisma.attendanceRecord.upsert({
      where: { id: 'seed-att-sabbath-daniel' },
      update: {},
      create: { id: 'seed-att-sabbath-daniel', tenantId: tenant.id, eventId: 'seed-event-sabbath', memberId: daniel.id, method: 'QR' }
    }),
    prisma.attendanceRecord.upsert({
      where: { id: 'seed-att-sabbath-grace' },
      update: {},
      create: { id: 'seed-att-sabbath-grace', tenantId: tenant.id, eventId: 'seed-event-sabbath', memberId: grace.id, method: 'MANUAL' }
    }),
    prisma.attendanceRecord.upsert({
      where: { id: 'seed-att-pastyouth-daniel' },
      update: {},
      create: { id: 'seed-att-pastyouth-daniel', tenantId: tenant.id, eventId: pastUthMeeting.id, memberId: daniel.id, method: 'QR' }
    }),
    prisma.attendanceRecord.upsert({
      where: { id: 'seed-att-pastyouth-peter' },
      update: {},
      create: { id: 'seed-att-pastyouth-peter', tenantId: tenant.id, eventId: pastUthMeeting.id, memberId: peter.id, method: 'MANUAL' }
    })
  ]);

  // Communications with delivery rows.
  const welcomeComm = await prisma.communication.upsert({
    where: { id: 'seed-comm-welcome' },
    update: {},
    create: {
      id: 'seed-comm-welcome',
      tenantId: tenant.id,
      channel: 'SMS',
      subject: 'Sabbath Reminder',
      body: 'Join us this Sabbath at 9am for worship. God bless!',
      segment: 'All Members',
      createdById: admin.id,
      status: 'SENT',
      sentAt: new Date('2026-06-12T08:00:00.000Z')
    }
  });

  const youthComm = await prisma.communication.upsert({
    where: { id: 'seed-comm-youth' },
    update: {},
    create: {
      id: 'seed-comm-youth',
      tenantId: tenant.id,
      channel: 'WHATSAPP',
      subject: 'Youth Camp',
      body: 'Register for the August youth camp by 31 July.',
      segment: 'Youth Ministry',
      targetDepartmentId: youthDept.id,
      createdById: admin.id,
      status: 'QUEUED'
    }
  });

  await Promise.all([
    prisma.communicationDelivery.upsert({
      where: { id: 'seed-deliv-welcome-mary' },
      update: {},
      create: { id: 'seed-deliv-welcome-mary', communicationId: welcomeComm.id, recipient: '+254700000245', status: 'DELIVERED', providerRef: 'SMS-SEED-1', deliveredAt: new Date('2026-06-12T08:01:00.000Z') }
    }),
    prisma.communicationDelivery.upsert({
      where: { id: 'seed-deliv-welcome-daniel' },
      update: {},
      create: { id: 'seed-deliv-welcome-daniel', communicationId: welcomeComm.id, recipient: '+254700000246', status: 'SENT', providerRef: 'SMS-SEED-2' }
    }),
    prisma.communicationDelivery.upsert({
      where: { id: 'seed-deliv-youth-daniel' },
      update: {},
      create: { id: 'seed-deliv-youth-daniel', communicationId: youthComm.id, recipient: '+254700000246', status: 'QUEUED' }
    }),
    prisma.communicationDelivery.upsert({
      where: { id: 'seed-deliv-youth-peter' },
      update: {},
      create: { id: 'seed-deliv-youth-peter', communicationId: youthComm.id, recipient: '+254700000248', status: 'QUEUED' }
    })
  ]);

  // Pastoral requests from seeded members (varied status).
  await Promise.all([
    prisma.pastoralRequest.upsert({
      where: { id: 'seed-pastoral-mary' },
      update: {},
      create: {
        id: 'seed-pastoral-mary',
        tenantId: tenant.id,
        memberId: mary.id,
        type: 'PASTORAL_VISIT',
        status: 'SCHEDULED',
        subject: 'Home dedication',
        details: 'Requesting a pastor for a home dedication prayer.',
        preferredDate: new Date('2026-06-28T10:00:00.000Z'),
        assignedToUserId: admin.id,
        scheduledAt: new Date('2026-06-28T10:00:00.000Z')
      }
    }),
    prisma.pastoralRequest.upsert({
      where: { id: 'seed-pastoral-peter' },
      update: {},
      create: {
        id: 'seed-pastoral-peter',
        tenantId: tenant.id,
        memberId: peter.id,
        type: 'COUNSELING',
        status: 'REQUESTED',
        subject: 'Family counseling',
        details: 'Would like to speak with a pastor about a family matter.'
      }
    }),
    prisma.pastoralRequest.upsert({
      where: { id: 'seed-pastoral-esther' },
      update: {},
      create: {
        id: 'seed-pastoral-esther',
        tenantId: tenant.id,
        memberId: esther.id,
        type: 'PRAYER',
        status: 'COMPLETED',
        subject: 'Healing prayer',
        details: 'Prayer for recovery after illness.',
        resolutionNote: 'Visited and prayed with member; recovering well.'
      }
    })
  ]);

  console.info('Seeded ChurchKE demo tenant:', {
    tenantId: tenant.id,
    demoUsers: ['treasurer@churchke.test', 'admin@churchke.test', 'member@churchke.test'],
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
