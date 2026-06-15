'use client';

import type { EventType } from './api';

const TYPE_COLORS: Record<EventType, string> = {
  SERVICE: 'green',
  MEETING: 'blue',
  CONFERENCE: 'purple',
  OUTREACH: 'orange',
  FELLOWSHIP: 'cyan',
  TRAINING: 'geekblue',
  OTHER: 'default'
};

/** Ant Design Tag colour for an event type. */
export function eventTypeColor(type: EventType | string): string {
  return TYPE_COLORS[type as EventType] ?? 'default';
}

/** Format an ISO timestamp as a localised date + time for event display. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return new Date(value).toLocaleString();
}
