import { api } from '@/lib/api';

export type GroupRecord = {
  id: string;
  name: string;
  type: string;
  description?: string | null;
  meetingDay?: string | null;
  meetingTime?: string | null;
  location?: string | null;
  capacity?: number | null;
  isActive: boolean;
  leaderId?: string | null;
  leaderName?: string | null;
  orgUnitName: string;
  memberCount: number;
};

export type GroupMemberRecord = {
  memberId: string;
  fullName: string;
  memberNumber: string;
  phone?: string | null;
  role: string;
  joinedAt: string;
};

export type CreateGroupInput = {
  name: string;
  orgUnitId: string;
  type?: string;
  description?: string;
  leaderId?: string;
  meetingDay?: string;
  meetingTime?: string;
  location?: string;
  capacity?: number;
};

export async function loadGroups() {
  const response = await api.get<GroupRecord[]>('/groups');
  return response.data;
}

export async function createGroup(input: CreateGroupInput) {
  const response = await api.post<GroupRecord>('/groups', input);
  return response.data;
}

export async function deleteGroup(groupId: string) {
  const response = await api.delete(`/groups/${groupId}`);
  return response.data;
}

export async function loadGroupMembers(groupId: string) {
  const response = await api.get<GroupMemberRecord[]>(`/groups/${groupId}/members`);
  return response.data;
}

export async function addGroupMember(groupId: string, memberId: string, role?: string) {
  const response = await api.post(`/groups/${groupId}/members`, { memberId, role });
  return response.data;
}

export async function removeGroupMember(groupId: string, memberId: string) {
  const response = await api.delete(`/groups/${groupId}/members/${memberId}`);
  return response.data;
}
