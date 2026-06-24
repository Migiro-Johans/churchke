import { api } from '@/lib/api';

export type CommunicationChannel = 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH';

/**
 * A selectable target audience returned by the API. The `segment` field is the
 * canonical string the broadcast endpoint expects: 'ALL' | 'STATUS:ACTIVE' | 'DEPT:<id>'.
 */
export type SegmentOption = {
  label: string;
  segment: string;
  count: number;
};

export type BroadcastRecord = {
  id: string;
  channel: CommunicationChannel;
  subject: string | null;
  segment: string;
  sent: number;
  total: number;
  createdAt: string;
};

export type BroadcastResult = {
  delivered: number;
  skipped: number;
};

export type BroadcastPayload = {
  channel: CommunicationChannel;
  segment: string;
  subject?: string;
  body: string;
};

/**
 * Raw shape returned by GET /communications/segments. The server returns
 * pre-aggregated counts grouped by category rather than a flat option list,
 * so we flatten it here into the canonical `segment` strings the broadcast
 * endpoint expects ('ALL' | 'STATUS:<status>' | 'DEPT:<id>').
 */
type SegmentsResponse = {
  allMembers: number;
  byStatus: { status: string; count: number }[];
  departments: { id: string; name: string; memberCount: number }[];
};

function formatStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
}

export async function loadSegments(): Promise<SegmentOption[]> {
  const { data } = await api.get<SegmentsResponse>('/communications/segments');
  return [
    { label: 'All members', segment: 'ALL', count: data.allMembers },
    ...data.byStatus.map((row) => ({
      label: `Status: ${formatStatus(row.status)}`,
      segment: `STATUS:${row.status}`,
      count: row.count
    })),
    ...data.departments.map((dept) => ({
      label: dept.name,
      segment: `DEPT:${dept.id}`,
      count: dept.memberCount
    }))
  ];
}

export async function loadBroadcasts(): Promise<BroadcastRecord[]> {
  const { data } = await api.get<BroadcastRecord[]>('/communications');
  return data;
}

export async function sendBroadcast(payload: BroadcastPayload): Promise<BroadcastResult> {
  const { data } = await api.post<BroadcastResult>('/communications/broadcast', payload);
  return data;
}
