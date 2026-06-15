import { api } from '@/lib/api';

export type EventScope = 'upcoming' | 'past' | 'all';

export type EventType = 'SERVICE' | 'MEETING' | 'CONFERENCE' | 'OUTREACH' | 'FELLOWSHIP' | 'TRAINING' | 'OTHER';

export type EventRecord = {
  id: string;
  name: string;
  type: EventType;
  startsAt: string;
  endsAt: string | null;
  capacity: number | null;
  ticketed: boolean;
  attendanceCount: number;
  orgUnit: {
    id: string;
    code: string;
    name: string;
  } | null;
  department: {
    id: string;
    name: string;
  } | null;
};

export type CreateEventInput = {
  name: string;
  type: EventType;
  startsAt: string;
  endsAt?: string;
  orgUnitId: string;
  departmentId?: string;
  capacity?: number;
  ticketed?: boolean;
};

export type OrgUnitOption = {
  id: string;
  code: string;
  name: string;
  level: string;
};

export type DepartmentOption = {
  id: string;
  name: string;
};

export async function loadEvents(scope: EventScope): Promise<EventRecord[]> {
  const { data } = await api.get<EventRecord[]>('/events', { params: { scope } });
  return data;
}

export async function createEvent(input: CreateEventInput): Promise<EventRecord> {
  const { data } = await api.post<EventRecord>('/events', input);
  return data;
}

export async function deleteEvent(id: string): Promise<void> {
  await api.delete(`/events/${id}`);
}

export async function loadEventOrgUnits(): Promise<OrgUnitOption[]> {
  const { data } = await api.get<OrgUnitOption[]>('/membership/org-units');
  return data;
}

export async function loadEventDepartments(): Promise<DepartmentOption[]> {
  const { data } = await api.get<DepartmentOption[]>('/departments');
  return data;
}
