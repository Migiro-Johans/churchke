/**
 * Denomination presets — the org-hierarchy labels and role display names that
 * make ChurchKE work for any Christian tradition, not just Seventh-day Adventist.
 *
 * IMPORTANT: role `key`s are stable across every denomination because the
 * authorization layer (`@Roles('church_admin')` etc.) matches on them. Only the
 * human-facing `name` changes per tradition. `orgLevels` are ranked top (0,
 * broadest) to local congregation (highest rank).
 *
 * This file is plain CommonJS so it can be required by both the Prisma seed and
 * (via the build) the Nest API.
 */

// Functional permission bundles, keyed by the stable role key. These are the
// single source of truth for what each role can see and do — the frontend and
// API both gate on these capability strings (see apps/api/src/auth/capabilities.ts
// and apps/web/src/lib/capabilities.ts), NOT on the role key itself. An admin can
// later override any tenant's bundles without code changes.
//
// `admin:all` is a wildcard that expands to every capability. A couple of bundles
// were rationalised when this became the source of truth: the auditor is now
// read-only on accounting (accounting:read, not accounting:post), and a
// department leader sees Departments/Groups consistently with what they can edit.
const ROLE_PERMISSIONS = {
  platform_admin: ['admin:all'],
  district_pastor: [
    'reports:read', 'members:read', 'requests:manage',
    'communications:write', 'events:write', 'attendance:record',
    'workflows:write', 'portal:read'
  ],
  church_admin: [
    'members:write', 'giving:write', 'accounting:post', 'reports:read',
    'events:write', 'attendance:record', 'communications:write',
    'departments:write', 'departments:admin', 'groups:write', 'projects:write',
    'forms:write', 'workflows:write',
    'admin:view', 'portal:read'
  ],
  treasurer: ['giving:write', 'accounting:post', 'reports:read', 'projects:write', 'portal:read'],
  department_leader: [
    'departments:write', 'groups:write', 'events:write', 'attendance:record',
    'communications:write', 'projects:write', 'portal:read'
  ],
  auditor: ['reports:read', 'accounting:read', 'admin:view', 'portal:read'],
  member: ['portal:read']
};

const ROLE_KEYS = Object.keys(ROLE_PERMISSIONS);

// Build the role list for a denomination from a {key: displayName} map.
function buildRoles(names) {
  return ROLE_KEYS.map((key) => ({
    key,
    name: names[key],
    permissions: ROLE_PERMISSIONS[key]
  }));
}

function levels(...pairs) {
  return pairs.map(([key, name], rank) => ({ key, name, rank }));
}

// Default giving categories (funds) per tradition. The first three are used by
// the demo seed, so every preset defines at least three. `restricted` funds may
// only be spent on their stated purpose.
function funds(...triples) {
  return triples.map(([code, name, restricted = false]) => ({ code, name, restricted }));
}

// Membership statuses/stages. Tuple: [key, name, color, countsAsActive].
// Every preset MUST include a stable 'ACTIVE' key (dashboards count it). `color`
// is an Ant Design tag colour. `rank` is assigned by order.
function statuses(...tuples) {
  return tuples.map(([key, name, color = 'default', countsAsActive = false], rank) => ({
    key,
    name,
    color,
    countsAsActive,
    rank
  }));
}

const DENOMINATIONS = {
  sda: {
    label: 'Seventh-day Adventist',
    worshipDay: 'SATURDAY',
    orgLevels: levels(
      ['DIVISION', 'Division'],
      ['UNION', 'Union'],
      ['CONFERENCE', 'Conference'],
      ['MISSION', 'Mission'],
      ['DISTRICT', 'District'],
      ['CHURCH', 'Church']
    ),
    funds: funds(
      ['TITHE', 'Tithe'],
      ['OFFERING', 'Combined Offering'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Active', 'green', true],
      ['NEW_CONVERT', 'New Convert', 'cyan', true],
      ['VISITOR', 'Visitor', 'blue'],
      ['MISSING', 'Missing', 'gold'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'District Pastor',
      church_admin: 'Church Clerk',
      treasurer: 'Treasurer',
      department_leader: 'Department Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  },

  catholic: {
    label: 'Roman Catholic',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['PROVINCE', 'Ecclesiastical Province'],
      ['DIOCESE', 'Diocese'],
      ['DEANERY', 'Deanery'],
      ['PARISH', 'Parish']
    ),
    funds: funds(
      ['OFFERTORY', 'Sunday Offertory'],
      ['SECOND_COLLECTION', 'Second Collection'],
      ['BUILDING', 'Building & Maintenance', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Active', 'green', true],
      ['CATECHUMEN', 'Catechumen (RCIA)', 'geekblue'],
      ['CONFIRMED', 'Confirmed', 'green', true],
      ['VISITOR', 'Visitor', 'blue'],
      ['INACTIVE', 'Lapsed', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'Dean (Vicar Forane)',
      church_admin: 'Parish Administrator',
      treasurer: 'Parish Finance Officer',
      department_leader: 'Sodality / Ministry Leader',
      auditor: 'Diocesan Auditor',
      member: 'Parishioner'
    })
  },

  anglican: {
    label: 'Anglican / Episcopal',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['PROVINCE', 'Province'],
      ['DIOCESE', 'Diocese'],
      ['ARCHDEACONRY', 'Archdeaconry'],
      ['DEANERY', 'Deanery'],
      ['PARISH', 'Parish']
    ),
    funds: funds(
      ['OFFERTORY', 'Weekly Offertory'],
      ['PLEDGE', 'Stewardship Pledge'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Active', 'green', true],
      ['CATECHUMEN', 'Catechumen', 'geekblue'],
      ['CONFIRMED', 'Confirmed', 'green', true],
      ['VISITOR', 'Visitor', 'blue'],
      ['INACTIVE', 'Lapsed', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'Area Dean',
      church_admin: 'Parish Administrator',
      treasurer: 'Parish Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Parishioner'
    })
  },

  methodist: {
    label: 'Methodist',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['CONNEXION', 'Connexion'],
      ['ANNUAL_CONFERENCE', 'Annual Conference'],
      ['DISTRICT', 'District'],
      ['CIRCUIT', 'Circuit'],
      ['CHURCH', 'Local Church']
    ),
    funds: funds(
      ['OFFERING', 'Tithes & Offerings'],
      ['APPORTIONMENT', 'Connectional Apportionment'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Professing Member', 'green', true],
      ['BAPTIZED_MEMBER', 'Baptized Member', 'cyan', true],
      ['CONSTITUENT', 'Constituent', 'blue'],
      ['VISITOR', 'Visitor', 'blue'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'District Superintendent',
      church_admin: 'Church Administrator',
      treasurer: 'Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  },

  presbyterian: {
    label: 'Presbyterian / Reformed',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['GENERAL_ASSEMBLY', 'General Assembly'],
      ['SYNOD', 'Synod'],
      ['PRESBYTERY', 'Presbytery'],
      ['CONGREGATION', 'Congregation']
    ),
    funds: funds(
      ['OFFERING', 'General Offering'],
      ['PLEDGE', 'Stewardship Pledge'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Communicant Member', 'green', true],
      ['BAPTIZED', 'Baptized (Non-communicant)', 'cyan'],
      ['VISITOR', 'Visitor', 'blue'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'Presbytery Moderator',
      church_admin: 'Session Clerk',
      treasurer: 'Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  },

  baptist: {
    label: 'Baptist',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['CONVENTION', 'Convention'],
      ['ASSOCIATION', 'Association'],
      ['CHURCH', 'Church']
    ),
    funds: funds(
      ['TITHE', 'Tithes & Offerings'],
      ['MISSIONS', 'Missions / Cooperative Program'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Active Member', 'green', true],
      ['NEW_CONVERT', 'New Convert', 'cyan', true],
      ['CANDIDATE', 'Baptism Candidate', 'geekblue'],
      ['VISITOR', 'Visitor', 'blue'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'Association Director',
      church_admin: 'Church Clerk',
      treasurer: 'Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  },

  pentecostal: {
    label: 'Pentecostal / Charismatic',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['NATIONAL', 'National Office'],
      ['REGION', 'Region'],
      ['DISTRICT', 'District'],
      ['CHURCH', 'Local Church']
    ),
    funds: funds(
      ['TITHE', 'Tithe'],
      ['OFFERING', 'Offering'],
      ['BUILDING', 'Building / Project Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Active Member', 'green', true],
      ['NEW_CONVERT', 'New Convert', 'cyan', true],
      ['VISITOR', 'First-time Visitor', 'blue'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Transferred Out', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'District Overseer',
      church_admin: 'Church Administrator',
      treasurer: 'Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  },

  nondenominational: {
    label: 'Non-denominational / Independent',
    worshipDay: 'SUNDAY',
    orgLevels: levels(
      ['NETWORK', 'Network'],
      ['CHURCH', 'Church'],
      ['CAMPUS', 'Campus']
    ),
    funds: funds(
      ['GENERAL', 'General Fund'],
      ['MISSIONS', 'Missions'],
      ['BUILDING', 'Building Fund', true]
    ),
    memberStatuses: statuses(
      ['ACTIVE', 'Member', 'green', true],
      ['NEW_BELIEVER', 'New Believer', 'cyan', true],
      ['REGULAR_ATTENDER', 'Regular Attender', 'blue', true],
      ['VISITOR', 'First-time Guest', 'blue'],
      ['INACTIVE', 'Inactive', 'gold'],
      ['TRANSFERRED_OUT', 'Moved Away', 'default'],
      ['DECEASED', 'Deceased', 'red']
    ),
    roles: buildRoles({
      platform_admin: 'Platform Admin',
      district_pastor: 'Network Overseer',
      church_admin: 'Church Administrator',
      treasurer: 'Treasurer',
      department_leader: 'Ministry Leader',
      auditor: 'Auditor',
      member: 'Member'
    })
  }
};

module.exports = { DENOMINATIONS, ROLE_PERMISSIONS, ROLE_KEYS };
