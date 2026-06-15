'use client';

import React from 'react';
import { Tag } from 'antd';
import type { TableProps } from 'antd';
import type { MemberRecord } from '@/lib/api';

export function buildMemberColumns(): TableProps<MemberRecord>['columns'] {
  return [
    { title: 'Member No.', dataIndex: 'memberNumber', width: 130 },
    { title: 'Name', dataIndex: 'fullName' },
    { title: 'Phone', dataIndex: 'phone', responsive: ['md'] },
    { title: 'Email', dataIndex: 'email', responsive: ['lg'] },
    { title: 'Church', dataIndex: ['orgUnit', 'name'], responsive: ['md'] },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => <Tag color={status === 'ACTIVE' ? 'green' : status === 'VISITOR' ? 'blue' : 'gold'}>{status}</Tag>
    }
  ];
}
