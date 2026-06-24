import { api } from '@/lib/api';

export type PortalContribution = {
  id: string;
  fund: string;
  amount: number;
  channel: string;
  status: string;
  receiptNumber?: string;
  contributionAt: string;
};

export type PortalPledge = {
  id: string;
  fund: string;
  amount: number;
  fulfilled: number;
  progressPct: number;
  status: string;
  startDate?: string;
  endDate?: string;
};

export type PortalRequestType = 'VISITATION' | 'PASTORAL_VISIT' | 'PRAYER' | 'COUNSELING' | 'OTHER';

export type PortalRequest = {
  id: string;
  type: PortalRequestType;
  subject: string;
  details?: string;
  status: string;
  preferredDate?: string;
  scheduledAt?: string;
  createdAt: string;
};

export type CreatePortalRequestInput = {
  type: PortalRequestType;
  subject: string;
  details?: string;
  preferredDate?: string;
};

export async function loadMyContributions() {
  const response = await api.get<PortalContribution[]>('/portal/me/contributions');
  return response.data;
}

export async function loadMyPledges() {
  const response = await api.get<PortalPledge[]>('/portal/me/pledges');
  return response.data;
}

export async function loadMyRequests() {
  const response = await api.get<PortalRequest[]>('/portal/requests');
  return response.data;
}

export async function emailMyReceipt(contributionId: string) {
  const response = await api.post<{ message: string }>(`/portal/me/contributions/${contributionId}/receipt`, {});
  return response.data;
}

export async function createPortalRequest(input: CreatePortalRequestInput) {
  const response = await api.post<PortalRequest>('/portal/requests', input);
  return response.data;
}

export type PortalFund = { id: string; code: string; name: string; restricted: boolean };

export type RecurringGift = {
  id: string;
  amount: number;
  channel: string;
  frequency: string;
  status: string;
  nextRunDate: string;
  lastRunAt?: string | null;
  fund: string;
};

export type GiveOnceInput = { fundId: string; amount: number; channel?: string };
export type CreateRecurringInput = {
  fundId: string;
  amount: number;
  frequency: string;
  channel?: string;
  startDate?: string;
};

export async function loadPortalFunds() {
  const response = await api.get<PortalFund[]>('/portal/funds');
  return response.data;
}

export async function giveOnce(input: GiveOnceInput) {
  const response = await api.post('/portal/me/give', input);
  return response.data;
}

export async function loadMyRecurring() {
  const response = await api.get<RecurringGift[]>('/portal/me/recurring');
  return response.data;
}

export async function createRecurring(input: CreateRecurringInput) {
  const response = await api.post<RecurringGift>('/portal/me/recurring', input);
  return response.data;
}

export async function updateRecurring(id: string, status: 'ACTIVE' | 'PAUSED' | 'CANCELLED') {
  const response = await api.patch<RecurringGift>(`/portal/me/recurring/${id}`, { status });
  return response.data;
}
