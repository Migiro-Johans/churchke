import axios from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api',
  timeout: 15000
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('churchke.token') : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Guard so a burst of parallel 401s (e.g. an expired token across many queries)
// only signals auth-expiry ONCE. Without this, every 401 re-dispatches the event,
// the shell clears+refetches active queries, those 401 again → infinite loop.
let authExpiredSignaled = false;

api.interceptors.response.use(
  (response) => {
    authExpiredSignaled = false; // a successful response means auth works again
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.localStorage.removeItem('churchke.token');
      if (!authExpiredSignaled) {
        authExpiredSignaled = true;
        window.dispatchEvent(new Event('churchke.auth-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export type DashboardContribution = {
  id: string;
  fund: string;
  member: string;
  memberNumber?: string;
  amount: number;
  channel: string;
  status: string;
  receiptNumber?: string;
  contributionAt: string;
};

export type DashboardData = {
  members: number;
  contributions: number;
  projects: number;
  attendance: number;
  attendanceRate: number;
  projectPledges: number;
  pendingContributions: number;
  givingTrend: Array<{ month: string; value: number }>;
  givingByFund: Array<{ type: string; value: number }>;
  givingByChannel: Array<{ type: string; value: number; count: number }>;
  projectsSummary: Array<{
    id: string;
    name: string;
    category: string;
    budget: number;
    raised: number;
    spent: number;
    progressPct: number;
    status: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    entityId?: string;
    createdAt: string;
    metadata?: unknown;
  }>;
  recentContributions: DashboardContribution[];
};

export type FundLookup = {
  id: string;
  code: string;
  name: string;
  restricted: boolean;
};

export type AccountLookup = {
  id: string;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
};

export type JournalEntryRecord = {
  id: string;
  description: string;
  source: string;
  postedAt: string;
  lines: Array<{
    id: string;
    debit: string;
    credit: string;
    memo?: string;
    account: {
      code: string;
      name: string;
      type: AccountLookup['type'];
    };
    fund?: {
      code: string;
      name: string;
    };
  }>;
};

export type PostJournalEntryInput = {
  description: string;
  source: string;
  lines: Array<{
    accountId: string;
    debit: number;
    credit: number;
    memo?: string;
  }>;
};

export type OrgUnitLookup = {
  id: string;
  code: string;
  name: string;
  level: string;
};

export type MemberRecord = {
  id: string;
  memberNumber: string;
  fullName: string;
  gender: 'FEMALE' | 'MALE' | 'OTHER' | 'UNDISCLOSED';
  phone?: string;
  email?: string;
  occupation?: string;
  address?: string;
  status: 'ACTIVE' | 'MISSING' | 'TRANSFERRED_OUT' | 'DECEASED' | 'VISITOR' | 'NEW_CONVERT' | 'INACTIVE';
  createdAt: string;
  orgUnit: {
    code: string;
    name: string;
    level: string;
  };
  family?: {
    name: string;
  };
};

export type CreateMemberInput = {
  orgUnitId: string;
  memberNumber: string;
  fullName: string;
  gender?: 'FEMALE' | 'MALE' | 'OTHER' | 'UNDISCLOSED';
  phone?: string;
  email?: string;
  occupation?: string;
  address?: string;
  emergencyContact?: string;
  status?: 'ACTIVE' | 'MISSING' | 'TRANSFERRED_OUT' | 'DECEASED' | 'VISITOR' | 'NEW_CONVERT' | 'INACTIVE';
};

export type RecordContributionInput = {
  memberNumber?: string;
  fundCode: string;
  amount: number;
  channel: 'CASH' | 'MPESA' | 'CARD' | 'BANK' | 'ONLINE' | 'BULK_UPLOAD';
  externalRef?: string;
};

export type ReconcileContributionInput = {
  assetAccountId: string;
  revenueAccountId: string;
  receiptNumber?: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  roleNames: string[];
  // Effective capabilities resolved from the user's roles — the UI gates on these.
  capabilities: string[];
  tenant: {
    id: string;
    name: string;
    slug: string;
    denomination?: string | null;
    worshipDay?: string | null;
    orgLevels?: Array<{ key: string; name: string; rank: number }>;
    memberStatuses?: Array<{ key: string; name: string; color: string; countsAsActive: boolean }>;
  };
  member?: {
    id: string;
    memberNumber: string;
    fullName: string;
  };
  mfaEnabled: boolean;
  lastLoginAt?: string;
};

export async function loadDashboard() {
  const response = await api.get<DashboardData>('/erp/dashboard');
  return response.data;
}

export async function loadAccounts() {
  const response = await api.get<AccountLookup[]>('/accounting/accounts');
  return response.data;
}

export async function loadJournalEntries() {
  const response = await api.get<JournalEntryRecord[]>('/accounting/journal-entries');
  return response.data;
}

export async function postJournalEntry(input: PostJournalEntryInput) {
  const response = await api.post<JournalEntryRecord>('/accounting/journal-entries', input);
  return response.data;
}

export async function loadFunds() {
  const response = await api.get<FundLookup[]>('/giving/funds');
  return response.data;
}

export async function loadOrgUnits() {
  const response = await api.get<OrgUnitLookup[]>('/membership/org-units');
  return response.data;
}

export async function loadMembers(search?: string) {
  const response = await api.get<MemberRecord[]>('/membership/members', { params: { search: search || undefined } });
  return response.data;
}

export async function createMember(input: CreateMemberInput) {
  const response = await api.post<MemberRecord>('/membership/members', input);
  return response.data;
}

export async function recordContribution(input: RecordContributionInput) {
  const response = await api.post('/giving/contributions', input);
  return response.data;
}

export async function reconcileContribution(contributionId: string, input: ReconcileContributionInput) {
  const response = await api.post(`/giving/contributions/${contributionId}/reconcile`, input);
  return response.data;
}

export async function demoLogin(email = 'treasurer@churchke.test') {
  const response = await api.post<{ accessToken: string; mfaRequired: boolean }>('/auth/demo-login', { email });
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('churchke.token', response.data.accessToken);
  }
  return response.data;
}

export async function login(input: LoginInput) {
  const response = await api.post<{ accessToken: string; mfaRequired: boolean }>('/auth/login', input);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('churchke.token', response.data.accessToken);
  }
  return response.data;
}

export async function loadCurrentUser() {
  const response = await api.get<AuthUser>('/auth/me');
  return response.data;
}

export function logout() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('churchke.token');
  }
}
