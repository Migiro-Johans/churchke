'use client';

import React from 'react';
import { Tag } from 'antd';
import type { TableProps } from 'antd';
import type { MemberRecord } from '@/lib/api';

type StatusMeta = { name: string; color: string };

// statusMap maps a tenant's status key -> { display name, tag colour }. Falls
// back to the raw key + a sensible colour when a status isn't in the map.
export function buildMemberColumns(statusMap: Record<string, StatusMeta> = {}): TableProps<MemberRecord>['columns'] {
  return [
    { title: 'Member No.', dataIndex: 'memberNumber', width: 130 },
    { title: 'Name', dataIndex: 'fullName' },
    { title: 'Phone', dataIndex: 'phone', responsive: ['md'] },
    { title: 'Email', dataIndex: 'email', responsive: ['lg'] },
    { title: 'Church', dataIndex: ['orgUnit', 'name'], responsive: ['md'] },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => {
        const meta = statusMap[status];
        return <Tag color={meta?.color ?? 'default'}>{meta?.name ?? status}</Tag>;
      }
    }
  ];
}
