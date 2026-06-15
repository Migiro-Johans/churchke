'use client';

import React from 'react';
import { Button, Card, Col, Input, Row, Space, Statistic, Table } from 'antd';
import type { TableProps } from 'antd';
import type { DashboardData, MemberRecord, OrgUnitLookup } from '@/lib/api';

type MembershipViewProps = {
  dashboard: DashboardData;
  members: MemberRecord[];
  orgUnits: OrgUnitLookup[];
  memberColumns: TableProps<MemberRecord>['columns'];
  isMobile: boolean;
  hasToken: boolean;
  canManageMembers: boolean;
  isLoading: boolean;
  connectDemoData: () => void;
  onSearch: (value: string) => void;
  openMemberDrawer: () => void;
};

export function MembershipView({
  dashboard,
  members,
  orgUnits,
  memberColumns,
  isMobile,
  hasToken,
  canManageMembers,
  isLoading,
  connectDemoData,
  onSearch,
  openMemberDrawer
}: MembershipViewProps) {
  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Registry Size" value={members.length || dashboard.members} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Active Members" value={members.filter((member) => member.status === 'ACTIVE').length || dashboard.members} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Org Units" value={orgUnits.length} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="Member Registry"
        extra={
          <Space>
            {!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}
            <Button type="primary" disabled={!canManageMembers} onClick={openMemberDrawer}>Add Member</Button>
          </Space>
        }
      >
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Input.Search placeholder="Search name, member number, phone, or email" allowClear enterButton onSearch={onSearch} />
          <Table
            rowKey="id"
            columns={memberColumns}
            dataSource={members}
            loading={isLoading}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 760 }}
            size={isMobile ? 'small' : 'middle'}
          />
        </Space>
      </Card>
    </>
  );
}
