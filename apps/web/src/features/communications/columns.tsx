'use client';

import React from 'react';
import { Tag } from 'antd';
import type { TableProps } from 'antd';
import { formatDate } from '@/lib/format';
import type { BroadcastRecord, CommunicationChannel } from './api';

/** Ant Design Tag colour for a communication channel. */
export function channelColor(channel: CommunicationChannel | string): string {
  if (channel === 'EMAIL') return 'blue';
  if (channel === 'SMS') return 'green';
  if (channel === 'WHATSAPP') return 'cyan';
  if (channel === 'PUSH') return 'gold';
  return 'default';
}

export function buildBroadcastColumns(): TableProps<BroadcastRecord>['columns'] {
  return [
    {
      title: 'Channel',
      dataIndex: 'channel',
      render: (channel: CommunicationChannel) => <Tag color={channelColor(channel)}>{channel}</Tag>
    },
    {
      title: 'Subject / Segment',
      key: 'subject',
      render: (_, row) => (
        <div>
          <div>{row.subject ?? '(no subject)'}</div>
          <Tag style={{ marginTop: 4 }}>{row.segment}</Tag>
        </div>
      )
    },
    {
      title: 'Sent / Total',
      key: 'sent',
      render: (_, row) => `${row.sent} / ${row.total}`,
      sorter: (a, b) => a.sent - b.sent
    },
    {
      title: 'Sent At',
      dataIndex: 'createdAt',
      responsive: ['md'],
      render: (value: string) => formatDate(value),
      sorter: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    }
  ];
}
