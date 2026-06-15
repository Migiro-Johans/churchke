'use client';

import React, { useState } from 'react';
import {
  Button,
  Card,
  Col,
  Empty,
  Grid,
  Input,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table
} from 'antd';
import { ReloadOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import { loadAuditLogs, loadRoles, loadSecurityOverview, loadUsers } from './api';
import { buildAuditColumns, buildRoleColumns, buildUserColumns } from './columns';

const ADMIN_ROLES = ['church_admin', 'platform_admin', 'auditor'];

export default function AdminView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const currentUser = useAppStore((s) => s.currentUser);
  const roles = currentUser?.roles ?? [];
  const canView = hasAnyRole(roles, ADMIN_ROLES);

  const [actionFilter, setActionFilter] = useState<string | undefined>(undefined);
  const [entityFilter, setEntityFilter] = useState<string | undefined>(undefined);

  const overviewQuery = useQuery({
    queryKey: ['admin', 'security-overview'],
    queryFn: loadSecurityOverview,
    enabled: canView
  });
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: loadUsers, enabled: canView });
  const rolesQuery = useQuery({ queryKey: ['admin', 'roles'], queryFn: loadRoles, enabled: canView });
  const auditQuery = useQuery({
    queryKey: ['admin', 'audit-logs', actionFilter ?? '', entityFilter ?? ''],
    queryFn: () => loadAuditLogs({ take: 50, action: actionFilter, entity: entityFilter }),
    enabled: canView
  });

  if (!canView) {
    return (
      <Card className="section">
        <Empty
          image={<SafetyCertificateOutlined style={{ fontSize: 48, color: '#bbb' }} />}
          description="Restricted — Security & Audit is available to church admins, platform admins, and auditors."
        />
      </Card>
    );
  }

  const overview = overviewQuery.data;
  const userColumns = buildUserColumns();
  const roleColumns = buildRoleColumns();
  const auditColumns = buildAuditColumns();

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            {overviewQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Total Users" value={overview?.totalUsers ?? 0} />
            )}
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            {overviewQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="MFA Adoption" value={overview?.mfaAdoptionPct ?? 0} suffix="%" precision={1} />
            )}
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            {overviewQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Never Logged In" value={overview?.usersNeverLoggedIn ?? 0} />
            )}
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            {overviewQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Logins (30d)" value={overview?.loginsLast30d ?? 0} />
            )}
          </Card>
        </Col>
      </Row>

      <Card className="section" title="Users">
        {usersQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : (usersQuery.data ?? []).length === 0 ? (
          <Empty description="No users" />
        ) : (
          <Table
            rowKey="id"
            columns={userColumns}
            dataSource={usersQuery.data ?? []}
            loading={usersQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 720 }}
            size={isMobile ? 'small' : 'middle'}
          />
        )}
      </Card>

      <Card className="section" title="Roles">
        {rolesQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : (rolesQuery.data ?? []).length === 0 ? (
          <Empty description="No roles" />
        ) : (
          <Table
            rowKey="key"
            columns={roleColumns}
            dataSource={rolesQuery.data ?? []}
            loading={rolesQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 560 }}
            size={isMobile ? 'small' : 'middle'}
          />
        )}
      </Card>

      <Card
        className="section"
        title="Audit Trail"
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => auditQuery.refetch()}
            loading={auditQuery.isFetching}
          >
            Refresh
          </Button>
        }
      >
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Row gutter={[12, 12]}>
            <Col xs={24} md={12}>
              <Input.Search
                placeholder="Filter by action (e.g. LOGIN)"
                allowClear
                enterButton
                onSearch={(value) => setActionFilter(value || undefined)}
              />
            </Col>
            <Col xs={24} md={12}>
              <Input.Search
                placeholder="Filter by entity (e.g. Member)"
                allowClear
                enterButton
                onSearch={(value) => setEntityFilter(value || undefined)}
              />
            </Col>
          </Row>
          {auditQuery.isLoading ? (
            <Skeleton active paragraph={{ rows: 5 }} />
          ) : (auditQuery.data ?? []).length === 0 ? (
            <Empty description="No audit activity" />
          ) : (
            <Table
              rowKey="id"
              columns={auditColumns}
              dataSource={auditQuery.data ?? []}
              loading={auditQuery.isFetching}
              pagination={{ pageSize: 10, size: isMobile ? 'small' : 'default' }}
              scroll={{ x: 640 }}
              size={isMobile ? 'small' : 'middle'}
            />
          )}
        </Space>
      </Card>
    </>
  );
}
