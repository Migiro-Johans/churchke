import { api } from '@/lib/api';
import type { MemberRecord } from '@/lib/api';

/** An event (service, group meeting, etc.) members can be checked in to. */
export type AttendanceEvent = {
  id: string;
  name: string;
  type: string;
  occurredAt: string;
};

/** A recent event row in the summary, including its recorded check-in count. */
export type SummaryEvent = {
  id: string;
  name: string;
  type: string;
  occurredAt: string;
  count: number;
};

export type AttendanceSummary = {
  totalCheckIns: number;
  uniqueMembers: number;
  lastEvents: SummaryEvent[];
};

/** A single breakdown row (by event type or by department). */
export type AttendanceBreakdown = {
  label: string;
  count: number;
};

export type AttendanceReport = {
  byEventType: AttendanceBreakdown[];
  byDepartment: AttendanceBreakdown[];
};

export type BulkAttendancePayload = {
  eventId: string;
  memberIds: string[];
};

export type BulkAttendanceResult = {
  recorded: number;
  skipped: number;
};

export async function loadSummary(): Promise<AttendanceSummary> {
  const { data } = await api.get<AttendanceSummary>('/attendance/summary');
  return data;
}

export async function loadEvents(): Promise<AttendanceEvent[]> {
  const { data } = await api.get<AttendanceEvent[]>('/attendance/events');
  return data;
}

export async function loadReport(): Promise<AttendanceReport> {
  const { data } = await api.get<AttendanceReport>('/attendance/report');
  return data;
}

/** Members are loaded through the shared membership endpoint (no dedicated list here). */
export async function loadMembers(): Promise<MemberRecord[]> {
  const { data } = await api.get<MemberRecord[]>('/membership/members');
  return data;
}

export async function recordBulkAttendance(payload: BulkAttendancePayload): Promise<BulkAttendanceResult> {
  const { data } = await api.post<BulkAttendanceResult>('/attendance/bulk', payload);
  return data;
}
