'use client';

import React from 'react';
import { Card, Col, Empty, Row, Skeleton, Space, Statistic, Table, Tag, Typography } from 'antd';
import type { TableProps } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatDate } from '@/lib/format';
import { loadBudgetSummary, type BudgetSummaryActivity } from './api';
import { activityStatusColor } from './constants';

const { Text } = Typography;

type BudgetTabProps = {
  departmentId: string;
  churchYear: number;
  isMobile: boolean;
};

export function BudgetTab({ departmentId, churchYear, isMobile }: BudgetTabProps) {
  const summaryQuery = useQuery({
    queryKey: ['departments', departmentId, 'budget', churchYear],
    queryFn: () => loadBudgetSummary(departmentId, churchYear)
  });

  if (summaryQuery.isLoading) {
    return <Skeleton active paragraph={{ rows: 4 }} />;
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return <Empty description="No budget summary available" />;
  }

  const summary = summaryQuery.data;
  const variance = Number(summary.variance);
  const varianceColor = variance < 0 ? '#cf1322' : '#3f8600';

  const columns: TableProps<BudgetSummaryActivity>['columns'] = [
    { title: 'Activity', dataIndex: 'title' },
    {
      title: 'Date',
      dataIndex: 'activityDate',
      width: 120,
      responsive: ['md'],
      render: (value: string | null) => (value ? formatDate(value) : '—')
    },
    {
      title: 'Budgeted',
      dataIndex: 'budgetedAmount',
      width: 130,
      align: 'right',
      render: (value: string) => formatCurrency(value)
    },
    {
      title: 'Actual',
      dataIndex: 'actualAmount',
      width: 130,
      align: 'right',
      render: (value: string) => formatCurrency(value)
    },
    {
      title: 'Variance',
      dataIndex: 'variance',
      width: 130,
      align: 'right',
      render: (value: string) => (
        <Text style={{ color: Number(value) < 0 ? '#cf1322' : '#3f8600' }}>{formatCurrency(value)}</Text>
      )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 130,
      render: (status: BudgetSummaryActivity['status']) => <Tag color={activityStatusColor(status)}>{status}</Tag>
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            <Statistic title={`Budget (${churchYear})`} value={formatCurrency(summary.budget)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            <Statistic title="Total Budgeted" value={formatCurrency(summary.totalBudgeted)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            <Statistic title="Total Actual" value={formatCurrency(summary.totalActual)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="metric-card">
            <Statistic title="Variance" value={formatCurrency(summary.variance)} valueStyle={{ color: varianceColor }} />
          </Card>
        </Col>
      </Row>
      {summary.activities.length === 0 ? (
        <Empty description={`No activities for ${churchYear}`} />
      ) : (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={summary.activities}
          pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
          scroll={{ x: 760 }}
          size={isMobile ? 'small' : 'middle'}
        />
      )}
    </Space>
  );
}
