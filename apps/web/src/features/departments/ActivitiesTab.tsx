'use client';

import React from 'react';
import {
  App,
  Button,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
  Skeleton,
  Space,
  Table,
  Tag
} from 'antd';
import type { TableProps } from 'antd';
import type { Dayjs } from 'dayjs';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatCurrency, formatDate } from '@/lib/format';
import {
  createDepartmentActivity,
  loadDepartmentActivities,
  updateDepartmentActivity,
  type ActivityStatus,
  type CreateActivityInput,
  type DepartmentActivity
} from './api';
import { ACTIVITY_STATUS_OPTIONS, activityStatusColor } from './constants';

type ActivitiesTabProps = {
  departmentId: string;
  churchYear: number;
  canManage: boolean;
  isMobile: boolean;
  drawerWidth: string | number;
};

type ActivityFormValues = {
  title: string;
  activityDate?: Dayjs | null;
  budgetedAmount?: number;
};

export function ActivitiesTab({ departmentId, churchYear, canManage, isMobile, drawerWidth }: ActivitiesTabProps) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<ActivityFormValues>();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const queryKey = ['departments', departmentId, 'activities', churchYear];
  const activitiesQuery = useQuery({
    queryKey,
    queryFn: () => loadDepartmentActivities(departmentId, churchYear)
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ['departments', departmentId, 'budget', churchYear] });
    queryClient.invalidateQueries({ queryKey: ['departments', 'list'] });
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateActivityInput) => createDepartmentActivity(departmentId, input),
    onSuccess: () => {
      message.success('Activity added');
      setDrawerOpen(false);
      form.resetFields();
      invalidate();
    },
    onError: () => message.error('Failed to add activity')
  });

  const updateMutation = useMutation({
    mutationFn: ({ activityId, ...input }: { activityId: string; status?: ActivityStatus; actualAmount?: number }) =>
      updateDepartmentActivity(activityId, input),
    onSuccess: () => {
      message.success('Activity updated');
      invalidate();
    },
    onError: () => message.error('Failed to update activity')
  });

  const openDrawer = () => {
    form.resetFields();
    setDrawerOpen(true);
  };

  const onSubmit = (values: ActivityFormValues) => {
    createMutation.mutate({
      title: values.title,
      churchYear,
      budgetedAmount: values.budgetedAmount,
      activityDate: values.activityDate ? values.activityDate.toISOString() : undefined
    });
  };

  const activities = activitiesQuery.data ?? [];

  const columns: TableProps<DepartmentActivity>['columns'] = [
    { title: 'Title', dataIndex: 'title' },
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
      width: 150,
      align: 'right',
      render: (value: string, row) =>
        canManage ? (
          <InputNumber<number>
            size="small"
            min={0}
            style={{ width: 120 }}
            defaultValue={Number(value)}
            formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(v) => Number((v ?? '').replace(/,/g, ''))}
            onBlur={(event) => {
              const next = Number((event.target.value ?? '').replace(/,/g, ''));
              if (Number.isFinite(next) && next !== Number(value)) {
                updateMutation.mutate({ activityId: row.id, actualAmount: next });
              }
            }}
          />
        ) : (
          formatCurrency(value)
        )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 160,
      render: (status: ActivityStatus, row) =>
        canManage ? (
          <Select
            size="small"
            value={status}
            options={ACTIVITY_STATUS_OPTIONS}
            style={{ width: 150 }}
            loading={updateMutation.isPending && updateMutation.variables?.activityId === row.id}
            onChange={(value) => updateMutation.mutate({ activityId: row.id, status: value })}
          />
        ) : (
          <Tag color={activityStatusColor(status)}>{status}</Tag>
        )
    }
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {canManage && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openDrawer}>
          Add Activity
        </Button>
      )}
      {activitiesQuery.isLoading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : activities.length === 0 ? (
        <Empty description={`No activities for ${churchYear}`} />
      ) : (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={activities}
          loading={activitiesQuery.isFetching}
          pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
          scroll={{ x: 720 }}
          size={isMobile ? 'small' : 'middle'}
        />
      )}

      <Drawer title="Add Activity" width={drawerWidth} open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item label="Church Year">
            <InputNumber value={churchYear} disabled style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Title" name="title" rules={[{ required: true, message: 'Enter a title' }]}>
            <Input placeholder="Annual retreat" />
          </Form.Item>
          <Form.Item label="Activity Date" name="activityDate">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Budgeted Amount (KES)" name="budgetedAmount">
            <InputNumber<number>
              min={0}
              style={{ width: '100%' }}
              placeholder="50000"
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => Number((value ?? '').replace(/,/g, ''))}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={createMutation.isPending} block>
            Add Activity
          </Button>
        </Form>
      </Drawer>
    </Space>
  );
}
