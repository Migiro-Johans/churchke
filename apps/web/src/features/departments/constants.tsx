'use client';

import type { ActivityStatus, DeptRole } from './api';

export const ACTIVITY_STATUS_OPTIONS: Array<{ label: string; value: ActivityStatus }> = [
  { label: 'Requested', value: 'REQUESTED' },
  { label: 'Acknowledged', value: 'ACKNOWLEDGED' },
  { label: 'Scheduled', value: 'SCHEDULED' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' }
];

export function activityStatusColor(status: ActivityStatus): string {
  if (status === 'COMPLETED') return 'green';
  if (status === 'SCHEDULED') return 'blue';
  if (status === 'ACKNOWLEDGED') return 'cyan';
  if (status === 'CANCELLED') return 'red';
  return 'gold';
}

export const DEPT_ROLE_OPTIONS: Array<{ label: string; value: DeptRole }> = [
  { label: 'Leader', value: 'LEADER' },
  { label: 'Assistant', value: 'ASSISTANT' },
  { label: 'Member', value: 'MEMBER' }
];

export function deptRoleColor(role: DeptRole): string {
  if (role === 'LEADER') return 'gold';
  if (role === 'ASSISTANT') return 'blue';
  return 'default';
}
