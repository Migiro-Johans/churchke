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

export async function loadSegments(): Promise<SegmentOption[]> {
  const { data } = await api.get<SegmentOption[]>('/communications/segments');
  return data;
}

export async function loadBroadcasts(): Promise<BroadcastRecord[]> {
  const { data } = await api.get<BroadcastRecord[]>('/communications');
  return data;
}

export async function sendBroadcast(payload: BroadcastPayload): Promise<BroadcastResult> {
  const { data } = await api.post<BroadcastResult>('/communications/broadcast', payload);
  return data;
}
