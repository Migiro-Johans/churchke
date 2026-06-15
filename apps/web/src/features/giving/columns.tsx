'use client';

import React from 'react';
import { Button, Tag } from 'antd';
import type { TableProps } from 'antd';
import type { ContributionRow } from '@/features/types';
import { contributionStatusColor, formatCurrency } from '@/lib/format';

type ContributionColumnOptions = {
  isMobile: boolean;
  canManageGiving: boolean;
  openReconcileModal: (row: ContributionRow) => void;
};

export function buildContributionColumns({
  isMobile,
  canManageGiving,
  openReconcileModal
}: ContributionColumnOptions): TableProps<ContributionRow>['columns'] {
  return [
    { title: 'Fund', dataIndex: 'fund', filters: [{ text: 'Tithe', value: 'Tithe' }], onFilter: (value, record) => record.fund === value },
    { title: 'Member', dataIndex: 'member', responsive: ['lg'], render: (value?: string) => value ?? 'Anonymous' },
    { title: 'Amount', dataIndex: 'amount', render: (value: number) => formatCurrency(value), sorter: (a, b) => a.amount - b.amount },
    { title: 'Channel', dataIndex: 'channel' },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => <Tag color={contributionStatusColor(status)}>{status}</Tag>
    },
    {
      title: 'Action',
      key: 'action',
      fixed: isMobile ? undefined : 'right',
      render: (_, row) => (
        <Button size="small" disabled={row.status === 'RECEIPTED' || !canManageGiving} onClick={() => openReconcileModal(row)}>
          Reconcile
        </Button>
      )
    }
  ];
}
