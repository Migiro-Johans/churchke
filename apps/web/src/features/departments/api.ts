import { api } from '@/lib/api';
import type { MemberRecord, OrgUnitLookup } from '@/lib/api';

export type DeptRole = 'LEADER' | 'ASSISTANT' | 'MEMBER';
export type ActivityStatus = 'REQUESTED' | 'ACKNOWLEDGED' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

/** A department row in the list view (money fields are serialized Decimals → strings). */
export type DepartmentSummary = {
  id: string;
  name: string;
  orgUnitId: string;
  leaderId?: string | null;
  objectives: string[];
  budget: string;
  createdAt: string;
  orgUnit?: {
    code: string;
    name: string;
    level: string;
  } | null;
  leader?: {
    id: string;
    memberNumber: string;
    fullName: string;
  } | null;
  memberCount: number;
  activityCount: number;
};

export type DepartmentMember = {
  id: string;
  departmentId: string;
  memberId: string;
  role: DeptRole;
  joinedAt: string;
  member: {
    id: string;
    memberNumber: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
};

export type DepartmentActivity = {
  id: string;
  tenantId: string;
  departmentId: string;
  title: string;
  description?: string | null;
  churchYear: number;
  activityDate?: string | null;
  status: ActivityStatus;
  budgetedAmount: string;
  actualAmount: string;
  createdAt: string;
};

export type BudgetSummaryActivity = {
  id: string;
  title: string;
  status: ActivityStatus;
  activityDate?: string | null;
  budgetedAmount: string;
  actualAmount: string;
  variance: string;
};

export type BudgetSummary = {
  churchYear: number;
  budget: string;
  totalBudgeted: string;
  totalActual: string;
  variance: string;
  activities: BudgetSummaryActivity[];
};

export type CreateDepartmentInput = {
  name: string;
  orgUnitId: string;
  objectives?: string[];
  budget?: number;
  leaderId?: string;
};

export type AddMemberInput = {
  memberId: string;
  role?: DeptRole;
};

export type CreateActivityInput = {
  title: string;
  churchYear: number;
  description?: string;
  activityDate?: string;
  budgetedAmount?: number;
  status?: ActivityStatus;
};

export type UpdateActivityInput = {
  title?: string;
  status?: ActivityStatus;
  actualAmount?: number;
  activityDate?: string;
  budgetedAmount?: number;
};

export async function loadDepartments(): Promise<DepartmentSummary[]> {
  const { data } = await api.get<DepartmentSummary[]>('/departments');
  return data;
}

export async function createDepartment(input: CreateDepartmentInput): Promise<DepartmentSummary> {
  const { data } = await api.post<DepartmentSummary>('/departments', input);
  return data;
}

export async function deleteDepartment(departmentId: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/departments/${departmentId}`);
  return data;
}

export async function loadDepartmentMembers(departmentId: string): Promise<DepartmentMember[]> {
  const { data } = await api.get<DepartmentMember[]>(`/departments/${departmentId}/members`);
  return data;
}

export async function addDepartmentMember(
  departmentId: string,
  input: AddMemberInput
): Promise<DepartmentMember> {
  const { data } = await api.post<DepartmentMember>(`/departments/${departmentId}/members`, input);
  return data;
}

export async function removeDepartmentMember(
  departmentId: string,
  memberId: string
): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/departments/${departmentId}/members/${memberId}`);
  return data;
}

export async function loadDepartmentActivities(
  departmentId: string,
  churchYear?: number
): Promise<DepartmentActivity[]> {
  const { data } = await api.get<DepartmentActivity[]>(`/departments/${departmentId}/activities`, {
    params: { churchYear: churchYear ?? undefined }
  });
  return data;
}

export async function createDepartmentActivity(
  departmentId: string,
  input: CreateActivityInput
): Promise<DepartmentActivity> {
  const { data } = await api.post<DepartmentActivity>(`/departments/${departmentId}/activities`, input);
  return data;
}

export async function updateDepartmentActivity(
  activityId: string,
  input: UpdateActivityInput
): Promise<DepartmentActivity> {
  const { data } = await api.patch<DepartmentActivity>(`/departments/activities/${activityId}`, input);
  return data;
}

export async function loadBudgetSummary(
  departmentId: string,
  churchYear?: number
): Promise<BudgetSummary> {
  const { data } = await api.get<BudgetSummary>(`/departments/${departmentId}/budget-summary`, {
    params: { churchYear: churchYear ?? undefined }
  });
  return data;
}

/** Org units for the create-department form (shared membership endpoint). */
export async function loadOrgUnits(): Promise<OrgUnitLookup[]> {
  const { data } = await api.get<OrgUnitLookup[]>('/membership/org-units');
  return data;
}

/** Members for leader selection + adding to a department (shared membership endpoint). */
export async function loadMembers(): Promise<MemberRecord[]> {
  const { data } = await api.get<MemberRecord[]>('/membership/members');
  return data;
}
