'use client';

import React from 'react';
import { Space, Tag } from 'antd';
import type { TableProps } from 'antd';
import { formatDate } from '@/lib/format';
import type { AdminRole, AdminUser, AuditLogRecord } from './api';

export function buildUserColumns(): TableProps<AdminUser>['columns'] {
  return [
    { title: 'Name', dataIndex: 'name' },
    { title: 'Email', dataIndex: 'email', responsive: ['md'] },
    {
      title: 'Roles',
      dataIndex: 'roles',
      render: (roles: AdminUser['roles']) =>
        roles.length === 0 ? (
          <Tag>None</Tag>
        ) : (
          <Space size={4} wrap>
            {roles.map((role) => (
              <Tag color="blue" key={`${role.key}-${role.orgUnitId ?? 'global'}`}>
                {role.name}
              </Tag>
            ))}
          </Space>
        )
    },
    {
      title: 'MFA',
      dataIndex: 'mfaEnabled',
      width: 90,
      align: 'center',
      render: (enabled: boolean) => <Tag color={enabled ? 'green' : 'red'}>{enabled ? 'On' : 'Off'}</Tag>
    },
    {
      title: 'Last Login',
      dataIndex: 'lastLoginAt',
      responsive: ['md'],
      render: (value: string | null) => (value ? formatDate(value) : <Tag color="gold">Never</Tag>)
    },
    {
      title: 'Member',
      dataIndex: 'memberName',
      responsive: ['lg'],
      render: (value: string | null) => value ?? '—'
    }
  ];
}

export function buildRoleColumns(): TableProps<AdminRole>['columns'] {
  return [
    { title: 'Key', dataIndex: 'key', render: (value: string) => <Tag>{value}</Tag> },
    { title: 'Name', dataIndex: 'name' },
    {
      title: 'Description',
      dataIndex: 'description',
      responsive: ['md'],
      render: (value: string | null) => value ?? '—'
    },
    { title: 'Users', dataIndex: 'userCount', width: 90, align: 'right' }
  ];
}

export function buildAuditColumns(): TableProps<AuditLogRecord>['columns'] {
  return [
    {
      title: 'When',
      dataIndex: 'createdAt',
      width: 140,
      render: (value: string) => formatDate(value)
    },
    {
      title: 'Actor',
      dataIndex: 'actorName',
      render: (_: unknown, record: AuditLogRecord) => record.actorName ?? record.actorEmail ?? 'System'
    },
    {
      title: 'Action',
      dataIndex: 'action',
      render: (value: string) => <Tag color="purple">{value}</Tag>
    },
    { title: 'Entity', dataIndex: 'entity', responsive: ['md'] },
    {
      title: 'Entity ID',
      dataIndex: 'entityId',
      responsive: ['lg'],
      render: (value: string | null) => value ?? '—'
    }
  ];
}
