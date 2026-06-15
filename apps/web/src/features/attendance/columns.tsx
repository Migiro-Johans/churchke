'use client';

import React from 'react';
import { Tag } from 'antd';
import type { TableProps } from 'antd';
import { formatDate } from '@/lib/format';
import type { SummaryEvent } from './api';

/** Ant Design Tag colour for an attendance event type. */
export function eventTypeColor(type: string): string {
  if (type === 'SERVICE') return 'green';
  if (type === 'GROUP') return 'blue';
  if (type === 'DEPARTMENT') return 'purple';
  return 'gold';
}

export function buildEventColumns(): TableProps<SummaryEvent>['columns'] {
  return [
    { title: 'Event', dataIndex: 'name' },
    {
      title: 'Type',
      dataIndex: 'type',
      responsive: ['md'],
      render: (type: string) => <Tag color={eventTypeColor(type)}>{type}</Tag>
    },
    {
      title: 'Date',
      dataIndex: 'occurredAt',
      responsive: ['md'],
      render: (value: string) => formatDate(value)
    },
    { title: 'Check-ins', dataIndex: 'count', width: 110, align: 'right' }
  ];
}
