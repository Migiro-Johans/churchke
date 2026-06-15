'use client';

import React from 'react';
import { Button, Card, Col, Flex, Progress, Row, Space, Statistic, Table, Tabs, Tag, Timeline } from 'antd';
import type { TableProps } from 'antd';
import { Column, Line, Pie } from '@ant-design/charts';
import type { DashboardData } from '@/lib/api';
import type { ContributionRow } from '../types';

type DashboardViewProps = {
  dashboard: DashboardData;
  contributionRows: ContributionRow[];
  contributionColumns: TableProps<ContributionRow>['columns'];
  givingTrendData: Array<{ month: string; value: number }>;
  channelAllocation: Array<{ type: string; value: number; count?: number }>;
  attendanceTrendData: Array<{ label: string; value: number }>;
  chartHeight: number;
  attendanceChartHeight: number;
  isMobile: boolean;
  hasToken: boolean;
  canManageGiving: boolean;
  connectDemoData: () => void;
  openContributionDrawer: () => void;
  openBatchModal: () => void;
};

export function DashboardView({
  dashboard,
  contributionRows,
  contributionColumns,
  givingTrendData,
  channelAllocation,
  attendanceTrendData,
  chartHeight,
  attendanceChartHeight,
  isMobile,
  hasToken,
  canManageGiving,
  connectDemoData,
  openContributionDrawer,
  openBatchModal
}: DashboardViewProps) {
  const primaryProject = dashboard.projectsSummary[0];

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={12} xl={6}>
          <Card className="metric-card">
            <Statistic title="Active Members" value={dashboard.members} suffix={<Tag color="blue">+8.4%</Tag>} />
          </Card>
        </Col>
        <Col xs={12} md={12} xl={6}>
          <Card className="metric-card">
            <Statistic title="Total Collections" prefix="KES" value={dashboard.contributions} />
          </Card>
        </Col>
        <Col xs={12} md={12} xl={6}>
          <Card className="metric-card">
            <Statistic title="Pending Gifts" value={dashboard.pendingContributions} />
          </Card>
        </Col>
        <Col xs={12} md={12} xl={6}>
          <Card className="metric-card">
            <Statistic title="Attendance Rate" value={dashboard.attendanceRate} suffix="%" />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="section">
        <Col xs={24} xl={14}>
          <Card
            title="Giving Trend"
            extra={
              <Space>
                {!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}
                <Button type={isMobile ? 'primary' : 'default'} disabled={!canManageGiving} onClick={openContributionDrawer}>
                  Record Gift
                </Button>
              </Space>
            }
          >
            <Line data={givingTrendData} xField="month" yField="value" height={chartHeight} axis={{ y: { title: isMobile ? false : 'KES millions' } }} />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card title="Channel Allocation">
            <Pie data={channelAllocation} angleField="value" colorField="type" height={chartHeight} innerRadius={0.55} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="section">
        <Col xs={24} xl={15}>
          <Card title="Treasury Workbench" extra={<Button onClick={openBatchModal}>Approve Batch</Button>}>
            <Table
              columns={contributionColumns}
              dataSource={contributionRows}
              pagination={{ pageSize: 4, size: isMobile ? 'small' : 'default' }}
              scroll={{ x: 620 }}
              size={isMobile ? 'small' : 'middle'}
            />
          </Card>
        </Col>
        <Col xs={24} xl={9}>
          <Card title={primaryProject?.name ?? 'Projects'}>
            <Flex vertical gap={16}>
              <Progress percent={primaryProject?.progressPct ?? 0} status="active" />
              <Statistic title="Raised" prefix="KES" value={primaryProject?.raised ?? 0} />
              <Timeline
                items={(dashboard.projectsSummary.length ? dashboard.projectsSummary : [{ name: 'No active projects', status: 'PLANNED', progressPct: 0 }]).map((project) => ({
                  color: project.status === 'ACTIVE' ? 'blue' : project.status === 'COMPLETE' ? 'green' : 'gray',
                  children: `${project.name} / ${project.progressPct}% / ${project.status}`
                }))}
              />
            </Flex>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="section">
        <Col xs={24} lg={12}>
          <Card title="Attendance Analytics">
            <Column data={attendanceTrendData} xField="label" yField="value" height={attendanceChartHeight} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Recent Activity">
            <Timeline
              items={(dashboard.recentActivity.length ? dashboard.recentActivity : [{ id: 'empty', action: 'No audit events yet', entity: 'System', createdAt: new Date().toISOString() }]).map((activity) => ({
                color: activity.action.includes('reconcile') ? 'green' : 'blue',
                children: `${activity.action} / ${activity.entity} / ${new Date(activity.createdAt).toLocaleDateString()}`
              }))}
            />
          </Card>
        </Col>
      </Row>

      <Card className="section" title="Role Dashboards">
        <Tabs
          items={[
            { key: 'pastor', label: 'Pastor', children: 'Membership growth, baptisms, transfers, missing members, and prayer requests.' },
            { key: 'treasurer', label: 'Treasurer', children: 'Daily collections, fund balances, M-Pesa reconciliation, bank deposits, and statements.' },
            { key: 'department', label: 'Department', children: 'Objectives, activities, budgets, attendance, and activity completion.' },
            { key: 'conference', label: 'Conference', children: 'Church performance, giving trends, membership statistics, and growth metrics.' }
          ]}
        />
      </Card>
    </>
  );
}
