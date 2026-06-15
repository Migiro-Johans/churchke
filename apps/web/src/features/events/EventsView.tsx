'use client';

import React from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Skeleton,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  message
} from 'antd';
import { CalendarOutlined, DeleteOutlined, PlusOutlined, TeamOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import {
  createEvent,
  deleteEvent,
  loadEventDepartments,
  loadEventOrgUnits,
  loadEvents,
  type CreateEventInput,
  type EventRecord,
  type EventScope,
  type EventType
} from './api';
import { eventTypeColor, formatDateTime } from './columns';

const MANAGE_ROLES = ['church_admin', 'district_pastor', 'department_leader'];

const SCOPE_OPTIONS: Array<{ label: string; value: EventScope }> = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Past', value: 'past' },
  { label: 'All', value: 'all' }
];

const TYPE_OPTIONS: Array<{ label: string; value: EventType }> = [
  { label: 'Service', value: 'SERVICE' },
  { label: 'Meeting', value: 'MEETING' },
  { label: 'Conference', value: 'CONFERENCE' },
  { label: 'Outreach', value: 'OUTREACH' },
  { label: 'Fellowship', value: 'FELLOWSHIP' },
  { label: 'Training', value: 'TRAINING' },
  { label: 'Other', value: 'OTHER' }
];

type EventFormValues = {
  name: string;
  type: EventType;
  startsAt: Dayjs;
  endsAt?: Dayjs | null;
  orgUnitId: string;
  departmentId?: string;
  capacity?: number;
  ticketed?: boolean;
};

export default function EventsView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const queryClient = useQueryClient();
  const [form] = Form.useForm<EventFormValues>();
  const [scope, setScope] = React.useState<EventScope>('upcoming');
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const currentUser = useAppStore((s) => s.currentUser);
  const roles = currentUser?.roles ?? [];
  const canManage = hasAnyRole(roles, MANAGE_ROLES);

  const eventsQuery = useQuery({ queryKey: ['events', scope], queryFn: () => loadEvents(scope) });
  const orgUnitsQuery = useQuery({ queryKey: ['events', 'org-units'], queryFn: loadEventOrgUnits });
  const departmentsQuery = useQuery({ queryKey: ['events', 'departments'], queryFn: loadEventDepartments });

  const createMutation = useMutation({
    mutationFn: (input: CreateEventInput) => createEvent(input),
    onSuccess: () => {
      message.success('Event created');
      setDrawerOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: () => {
      message.error('Failed to create event');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: () => {
      message.success('Event deleted');
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: () => {
      message.error('Failed to delete event');
    }
  });

  const events = eventsQuery.data ?? [];

  const orgUnitOptions = (orgUnitsQuery.data ?? []).map((unit) => ({ label: unit.name, value: unit.id }));
  const departmentOptions = (departmentsQuery.data ?? []).map((dept) => ({ label: dept.name, value: dept.id }));

  const openDrawer = () => {
    form.resetFields();
    setDrawerOpen(true);
  };

  const onSubmit = (values: EventFormValues) => {
    const payload: CreateEventInput = {
      name: values.name,
      type: values.type,
      startsAt: values.startsAt.toISOString(),
      orgUnitId: values.orgUnitId,
      ...(values.endsAt ? { endsAt: values.endsAt.toISOString() } : {}),
      ...(values.departmentId ? { departmentId: values.departmentId } : {}),
      ...(values.capacity != null ? { capacity: values.capacity } : {}),
      ...(values.ticketed != null ? { ticketed: values.ticketed } : {})
    };
    createMutation.mutate(payload);
  };

  const totalAttendance = events.reduce((sum, row) => sum + (row.attendanceCount ?? 0), 0);
  const ticketedCount = events.filter((row) => row.ticketed).length;

  const columns = [
    { title: 'Event', dataIndex: 'name' },
    {
      title: 'Type',
      dataIndex: 'type',
      render: (type: EventType) => <Tag color={eventTypeColor(type)}>{type}</Tag>
    },
    {
      title: 'Date / Time',
      dataIndex: 'startsAt',
      render: (value: string) => formatDateTime(value)
    },
    {
      title: 'Department',
      dataIndex: ['department', 'name'],
      responsive: ['md' as const],
      render: (_: unknown, row: EventRecord) => row.department?.name ?? '—'
    },
    {
      title: 'Church',
      dataIndex: ['orgUnit', 'name'],
      responsive: ['lg' as const],
      render: (_: unknown, row: EventRecord) => row.orgUnit?.name ?? '—'
    },
    {
      title: 'Capacity',
      dataIndex: 'capacity',
      responsive: ['md' as const],
      render: (capacity: number | null) => (capacity == null ? 'Unlimited' : capacity)
    },
    {
      title: 'Attendance',
      dataIndex: 'attendanceCount',
      render: (count: number) => count ?? 0
    },
    ...(canManage
      ? [
          {
            title: '',
            key: 'actions',
            width: 60,
            render: (_: unknown, row: EventRecord) => (
              <Popconfirm
                title="Delete event"
                description="This will remove the event."
                okText="Delete"
                okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                onConfirm={() => deleteMutation.mutate(row.id)}
              >
                <DeleteOutlined style={{ color: '#cf1322', cursor: 'pointer' }} />
              </Popconfirm>
            )
          }
        ]
      : [])
  ];

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Events" value={events.length} prefix={<CalendarOutlined />} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Total Attendance" value={totalAttendance} prefix={<TeamOutlined />} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Ticketed Events" value={ticketedCount} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="Events"
        extra={
          canManage ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={openDrawer}>
              Add Event
            </Button>
          ) : null
        }
      >
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Segmented
            options={SCOPE_OPTIONS}
            value={scope}
            onChange={(value) => setScope(value as EventScope)}
            block={isMobile}
          />
          {eventsQuery.isLoading ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : events.length === 0 ? (
            <Empty description="No events" />
          ) : (
            <Table
              rowKey="id"
              columns={columns}
              dataSource={events}
              loading={eventsQuery.isFetching}
              pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
              scroll={{ x: 760 }}
              size={isMobile ? 'small' : 'middle'}
            />
          )}
        </Space>
      </Card>

      <Drawer
        title="Add Event"
        width={isMobile ? '100%' : 480}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Form form={form} layout="vertical" initialValues={{ type: 'SERVICE', ticketed: false }} onFinish={onSubmit}>
          <Form.Item label="Event Name" name="name" rules={[{ required: true, message: 'Enter an event name' }]}>
            <Input placeholder="Sunday Service" />
          </Form.Item>
          <Form.Item label="Type" name="type" rules={[{ required: true, message: 'Select a type' }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item label="Starts At" name="startsAt" rules={[{ required: true, message: 'Select a start time' }]}>
            <DatePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Form.Item label="Ends At" name="endsAt">
            <DatePicker showTime style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
          </Form.Item>
          <Form.Item label="Church / Org Unit" name="orgUnitId" rules={[{ required: true, message: 'Select an org unit' }]}>
            <Select options={orgUnitOptions} loading={orgUnitsQuery.isLoading} placeholder="Select org unit" />
          </Form.Item>
          <Form.Item label="Department" name="departmentId">
            <Select
              options={departmentOptions}
              loading={departmentsQuery.isLoading}
              placeholder="Optional"
              allowClear
            />
          </Form.Item>
          <Form.Item label="Capacity" name="capacity">
            <InputNumber<number> min={0} style={{ width: '100%' }} placeholder="Leave blank for unlimited" />
          </Form.Item>
          <Form.Item label="Ticketed" name="ticketed" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={createMutation.isPending} block>
            Create Event
          </Button>
        </Form>
      </Drawer>
    </>
  );
}
