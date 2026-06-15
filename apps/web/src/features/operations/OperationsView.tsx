'use client';

import React from 'react';
import { Button, Card, Col, List, Progress, Row, Space, Statistic, Table, Tag, Timeline, Typography } from 'antd';
import type { TableProps } from 'antd';
import type { DashboardData } from '@/lib/api';
import type { ContributionRow } from '@/features/types';
import type { ActiveSection } from '@/lib/store';

const { Text } = Typography;

type OperationsViewProps = {
  section: Exclude<ActiveSection, 'dashboard' | 'membership' | 'accounting'>;
  dashboard: DashboardData;
  contributionRows: ContributionRow[];
  contributionColumns: TableProps<ContributionRow>['columns'];
  isMobile: boolean;
  hasToken: boolean;
  canManageGiving: boolean;
  connectDemoData: () => void;
  openContributionDrawer: () => void;
  openBatchModal: () => void;
};

type WorkItem = {
  key: string;
  name: string;
  owner: string;
  status: string;
  metric: string;
};

const statusColor: Record<string, string> = {
  ACTIVE: 'blue',
  COMPLETE: 'green',
  PLANNED: 'default',
  READY: 'green',
  REVIEW: 'gold',
  DRAFT: 'default',
  SCHEDULED: 'blue',
  OPEN: 'gold',
  RESOLVED: 'green',
  HIGH: 'red'
};

function workColumns(): TableProps<WorkItem>['columns'] {
  return [
    { title: 'Name', dataIndex: 'name' },
    { title: 'Owner', dataIndex: 'owner', responsive: ['md'] },
    { title: 'Metric', dataIndex: 'metric' },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => <Tag color={statusColor[status] ?? 'default'}>{status}</Tag>
    }
  ];
}

function fallbackProjects(dashboard: DashboardData): WorkItem[] {
  if (dashboard.projectsSummary.length) {
    return dashboard.projectsSummary.map((project) => ({
      key: project.id,
      name: project.name,
      owner: project.category,
      status: project.status,
      metric: `${project.progressPct}% funded`
    }));
  }

  return [
    { key: 'sanctuary', name: 'Sanctuary Construction', owner: 'Projects Board', status: 'ACTIVE', metric: '68% funded' },
    { key: 'youth', name: 'Youth Hall Upgrade', owner: 'Youth Department', status: 'REVIEW', metric: '12 bids' },
    { key: 'clinic', name: 'Community Clinic', owner: 'Health Ministries', status: 'PLANNED', metric: 'Q3 start' }
  ];
}

const communications: WorkItem[] = [
  { key: 'sabbath-bulletin', name: 'Sabbath Bulletin', owner: 'Communications', status: 'READY', metric: '1,842 recipients' },
  { key: 'giving-receipts', name: 'Giving Receipt Notices', owner: 'Treasury', status: 'SCHEDULED', metric: '213 queued' },
  { key: 'visitor-followup', name: 'Visitor Follow-up', owner: 'Pastoral Team', status: 'OPEN', metric: '17 contacts' }
];

const attendance: WorkItem[] = [
  { key: 'main-service', name: 'Main Service', owner: 'Deacons', status: 'ACTIVE', metric: '1,246 checked in' },
  { key: 'sabbath-school', name: 'Sabbath School', owner: 'Education', status: 'REVIEW', metric: '84 classes' },
  { key: 'youth-vespers', name: 'Youth Vespers', owner: 'Youth Department', status: 'SCHEDULED', metric: '6:00 PM' }
];

const departments: WorkItem[] = [
  { key: 'youth', name: 'Youth Department', owner: 'Department Lead', status: 'ACTIVE', metric: '8 activities' },
  { key: 'music', name: 'Music Ministry', owner: 'Choir Director', status: 'READY', metric: '14 teams' },
  { key: 'welfare', name: 'Welfare Ministry', owner: 'Welfare Lead', status: 'OPEN', metric: '23 cases' }
];

const events: WorkItem[] = [
  { key: 'camp-meeting', name: 'Camp Meeting', owner: 'Events Team', status: 'SCHEDULED', metric: 'Aug 12' },
  { key: 'baptism', name: 'Baptism Sabbath', owner: 'Pastoral Team', status: 'READY', metric: '31 candidates' },
  { key: 'stewardship', name: 'Stewardship Seminar', owner: 'Treasury', status: 'DRAFT', metric: 'Budget pending' }
];

const security: WorkItem[] = [
  { key: 'mfa', name: 'MFA Enrollment', owner: 'Security Admin', status: 'OPEN', metric: '6 admins pending' },
  { key: 'audit', name: 'Audit Review', owner: 'Auditor', status: 'REVIEW', metric: '42 events' },
  { key: 'roles', name: 'Role Exceptions', owner: 'Church Admin', status: 'HIGH', metric: '3 exceptions' }
];

export function OperationsView({
  section,
  dashboard,
  contributionRows,
  contributionColumns,
  isMobile,
  hasToken,
  canManageGiving,
  connectDemoData,
  openContributionDrawer,
  openBatchModal
}: OperationsViewProps) {
  if (section === 'treasury') {
    return (
      <>
        <Row gutter={[12, 12]}>
          <Col xs={12} md={6}>
            <Card className="metric-card">
              <Statistic title="Collections" prefix="KES" value={dashboard.contributions} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card className="metric-card">
              <Statistic title="Pending Gifts" value={dashboard.pendingContributions} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card className="metric-card">
              <Statistic title="Funds" value={dashboard.givingByFund.length || 4} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card className="metric-card">
              <Statistic title="Channels" value={dashboard.givingByChannel.length || 5} />
            </Card>
          </Col>
        </Row>

        <Card
          className="section"
          title="Treasury Workbench"
          extra={
            <Space>
              {!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}
              <Button disabled={!canManageGiving} onClick={openBatchModal}>Approve Batch</Button>
              <Button type="primary" disabled={!canManageGiving} onClick={openContributionDrawer}>Record Gift</Button>
            </Space>
          }
        >
          <Table
            columns={contributionColumns}
            dataSource={contributionRows}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 720 }}
            size={isMobile ? 'small' : 'middle'}
          />
        </Card>
      </>
    );
  }

  const moduleRows = {
    projects: fallbackProjects(dashboard),
    communications,
    attendance,
    departments,
    events,
    security
  }[section];

  const titles = {
    projects: 'Project Portfolio',
    communications: 'Communication Hub',
    attendance: 'Attendance Center',
    departments: 'Department Operations',
    events: 'Events Calendar',
    security: 'Security & Audit'
  };

  const metricOne = {
    projects: dashboard.projects || moduleRows.length,
    communications: 3,
    attendance: dashboard.attendance,
    departments: moduleRows.length,
    events: moduleRows.length,
    security: 42
  }[section];

  const metricTwo = {
    projects: dashboard.projectPledges,
    communications: 1842,
    attendance: dashboard.attendanceRate,
    departments: 23,
    events: 31,
    security: 3
  }[section];

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title={section === 'attendance' ? 'Check-ins' : 'Active Items'} value={metricOne} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic
              title={section === 'projects' ? 'Pledges' : section === 'attendance' ? 'Attendance Rate' : 'Priority Queue'}
              prefix={section === 'projects' ? 'KES' : undefined}
              suffix={section === 'attendance' ? '%' : undefined}
              value={metricTwo}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="This Week" value={moduleRows.filter((row) => row.status !== 'COMPLETE').length} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="section">
        <Col xs={24} xl={16}>
          <Card title={titles[section]} extra={!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}>
            <Table
              rowKey="key"
              columns={workColumns()}
              dataSource={moduleRows}
              pagination={false}
              scroll={{ x: 620 }}
              size={isMobile ? 'small' : 'middle'}
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Status">
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <Progress percent={section === 'projects' ? (dashboard.projectsSummary[0]?.progressPct ?? 68) : 76} />
              <List
                size="small"
                dataSource={moduleRows}
                renderItem={(item) => (
                  <List.Item>
                    <Text>{item.name}</Text>
                    <Tag color={statusColor[item.status] ?? 'default'}>{item.status}</Tag>
                  </List.Item>
                )}
              />
            </Space>
          </Card>
        </Col>
      </Row>

      <Card className="section" title="Recent Activity">
        <Timeline
          items={(dashboard.recentActivity.length ? dashboard.recentActivity : moduleRows).slice(0, 4).map((item) => {
            if ('action' in item) {
              return {
                color: item.action.includes('reconcile') ? 'green' : 'blue',
                children: `${item.action} / ${item.entity} / ${new Date(item.createdAt).toLocaleDateString()}`
              };
            }

            return {
              color: item.status === 'HIGH' ? 'red' : item.status === 'READY' ? 'green' : 'blue',
              children: `${item.name} / ${item.owner} / ${item.metric}`
            };
          })}
        />
      </Card>
    </>
  );
}
