'use client';

import React from 'react';
import { Tag } from 'antd';
import type { TableProps } from 'antd';
import type { AccountLookup, JournalEntryRecord } from '@/lib/api';

export function buildAccountColumns(): TableProps<AccountLookup>['columns'] {
  return [
    { title: 'Code', dataIndex: 'code', width: 110 },
    { title: 'Account', dataIndex: 'name' },
    {
      title: 'Type',
      dataIndex: 'type',
      render: (type: string) => <Tag color={type === 'ASSET' ? 'blue' : type === 'REVENUE' ? 'green' : type === 'EXPENSE' ? 'red' : 'default'}>{type}</Tag>
    }
  ];
}

export function buildJournalColumns(): TableProps<JournalEntryRecord>['columns'] {
  return [
    { title: 'Posted', dataIndex: 'postedAt', width: 140, render: (value: string) => new Date(value).toLocaleDateString() },
    { title: 'Description', dataIndex: 'description' },
    { title: 'Source', dataIndex: 'source', width: 120, render: (source: string) => <Tag>{source}</Tag> },
    {
      title: 'Amount',
      key: 'amount',
      width: 150,
      render: (_, entry) => `KES ${entry.lines.reduce((sum, line) => sum + Number(line.debit || 0), 0).toLocaleString()}`
    },
    {
      title: 'Lines',
      key: 'lines',
      responsive: ['lg'],
      render: (_, entry) => entry.lines.map((line) => `${line.account.code} ${Number(line.debit) > 0 ? 'Dr' : 'Cr'}`).join(', ')
    }
  ];
}
