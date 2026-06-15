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
