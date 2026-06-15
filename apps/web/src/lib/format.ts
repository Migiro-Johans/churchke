// Centralised display formatting for the ChurchKE web app.
// Extracted so currency / date / status-tag rendering is defined once and
// reused across feature views instead of being re-implemented inline.

import type { AccountLookup } from '@/lib/api';

/**
 * Format a numeric amount as Kenyan-shilling currency, matching the existing
 * `KES {value.toLocaleString()}` convention used throughout the UI.
 */
export function formatCurrency(value: number | string | null | undefined): string {
  const amount = typeof value === 'string' ? Number(value) : value ?? 0;
  const safe = Number.isFinite(amount) ? (amount as number) : 0;
  return `KES ${safe.toLocaleString()}`;
}

/**
 * Format an ISO date string for table/timeline display, matching the existing
 * `new Date(value).toLocaleDateString()` convention.
 */
export function formatDate(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  return new Date(value).toLocaleDateString();
}

/** Ant Design Tag colour for a contribution status. */
export function contributionStatusColor(status: string): string {
  if (status === 'PENDING') return 'gold';
  if (status === 'RECEIPTED') return 'green';
  return 'blue';
}

/** Ant Design Tag colour for a member status. */
export function memberStatusColor(status: string): string {
  if (status === 'ACTIVE') return 'green';
  if (status === 'VISITOR') return 'blue';
  return 'gold';
}

/** Ant Design Tag colour for a chart-of-accounts account type. */
export function accountTypeColor(type: AccountLookup['type'] | string): string {
  if (type === 'ASSET') return 'blue';
  if (type === 'REVENUE') return 'green';
  if (type === 'EXPENSE') return 'red';
  return 'default';
}

/** Ant Design Tag colour for a project status. */
export function projectStatusColor(status: string): string {
  if (status === 'ACTIVE') return 'blue';
  if (status === 'COMPLETE') return 'green';
  return 'gray';
}
