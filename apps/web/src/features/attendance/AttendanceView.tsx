'use client';

import React from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Grid,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  message
} from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import { formatDate } from '@/lib/format';
import {
  loadEvents,
  loadMembers,
  loadReport,
  loadSummary,
  recordBulkAttendance,
  type AttendanceBreakdown,
  type BulkAttendancePayload
} from './api';
import { buildEventColumns, eventTypeColor } from './columns';

const RECORD_ROLES = ['church_admin', 'district_pastor', 'department_leader'];

type RecordFormValues = {
  eventId: string;
  memberIds: string[];
};

export default function AttendanceView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const queryClient = useQueryClient();
  const [form] = Form.useForm<RecordFormValues>();

  const currentUser = useAppStore((s) => s.currentUser);
  const roles = currentUser?.roles ?? [];
  const canRecord = hasAnyRole(roles, RECORD_ROLES);

  const summaryQuery = useQuery({ queryKey: ['attendance', 'summary'], queryFn: loadSummary });
  const eventsQuery = useQuery({ queryKey: ['attendance', 'events'], queryFn: loadEvents });
  const reportQuery = useQuery({ queryKey: ['attendance', 'report'], queryFn: loadReport });
  const membersQuery = useQuery({ queryKey: ['attendance', 'members'], queryFn: loadMembers, enabled: canRecord });

  const recordMutation = useMutation({
    mutationFn: (payload: BulkAttendancePayload) => recordBulkAttendance(payload),
    onSuccess: (result) => {
      message.success(`Attendance recorded — ${result.recorded} recorded, ${result.skipped} skipped`);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['attendance', 'summary'] });
      queryClient.invalidateQueries({ queryKey: ['attendance', 'report'] });
    },
    onError: () => {
      message.error('Failed to record attendance');
    }
  });

  const summary = summaryQuery.data;
  const lastEvents = summary?.lastEvents ?? [];
  const eventColumns = buildEventColumns();

  const eventOptions = (eventsQuery.data ?? []).map((event) => ({
    label: `${event.name} · ${formatDate(event.occurredAt)}`,
    value: event.id
  }));

  const memberOptions = (membersQuery.data ?? []).map((member) => ({
    label: `${member.fullName} (${member.memberNumber})`,
    value: member.id
  }));

  const onSubmit = (values: RecordFormValues) => {
    recordMutation.mutate({ eventId: values.eventId, memberIds: values.memberIds });
  };

  const report = reportQuery.data;

  const renderBreakdown = (rows: AttendanceBreakdown[]) => (
    <Row gutter={[12, 12]}>
      {rows.map((row, idx) => (
        <Col xs={12} md={8} key={row.label ?? `breakdown-${idx}`}>
          <Card className="metric-card">
            <Statistic title={row.label} value={row.count} />
          </Card>
        </Col>
      ))}
    </Row>
  );

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            {summaryQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Total Check-ins" value={summary?.totalCheckIns ?? 0} />
            )}
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            {summaryQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Unique Members" value={summary?.uniqueMembers ?? 0} />
            )}
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            {summaryQuery.isLoading ? (
              <Skeleton active paragraph={false} />
            ) : (
              <Statistic title="Recent Events" value={lastEvents.length} />
            )}
          </Card>
        </Col>
      </Row>

      <Card className="section" title="Record Attendance">
        {canRecord ? (
          <Form form={form} layout="vertical" onFinish={onSubmit}>
            <Form.Item label="Event" name="eventId" rules={[{ required: true, message: 'Select an event' }]}>
              <Select
                options={eventOptions}
                loading={eventsQuery.isLoading}
                placeholder="Choose a service or group meeting"
                showSearch
                optionFilterProp="label"
                notFoundContent={eventsQuery.isLoading ? <Skeleton active paragraph={false} /> : 'No events'}
              />
            </Form.Item>
            <Form.Item label="Members" name="memberIds" rules={[{ required: true, message: 'Select at least one member' }]}>
              <Select
                mode="multiple"
                options={memberOptions}
                loading={membersQuery.isLoading}
                placeholder="Select members to check in"
                showSearch
                optionFilterProp="label"
                maxTagCount="responsive"
                notFoundContent={membersQuery.isLoading ? <Skeleton active paragraph={false} /> : 'No members'}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<CheckCircleOutlined />}
              loading={recordMutation.isPending}
              block
            >
              Record
            </Button>
          </Form>
        ) : (
          <Alert
            type="info"
            showIcon
            message="Read-only access"
            description="Recording attendance is available to church admins, district pastors, and department leaders."
          />
        )}
      </Card>

      <Card className="section" title="Recent Events">
        {summaryQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : lastEvents.length === 0 ? (
          <Empty description="No attendance recorded yet" />
        ) : (
          <Table
            rowKey="id"
            columns={eventColumns}
            dataSource={lastEvents}
            loading={summaryQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 560 }}
            size={isMobile ? 'small' : 'middle'}
          />
        )}
      </Card>

      <Card className="section" title="Attendance by Event Type">
        {reportQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 2 }} />
        ) : !report || report.byEventType.length === 0 ? (
          <Empty description="No data" />
        ) : (
          <Space direction="vertical" size={4} style={{ width: '100%' }}>
            <Space wrap>
              {report.byEventType.map((row) => (
                <Tag key={row.label} color={eventTypeColor(row.label)}>
                  {row.label}
                </Tag>
              ))}
            </Space>
            {renderBreakdown(report.byEventType)}
          </Space>
        )}
      </Card>

      <Card className="section" title="Attendance by Department">
        {reportQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 2 }} />
        ) : !report || report.byDepartment.length === 0 ? (
          <Empty description="No data" />
        ) : (
          renderBreakdown(report.byDepartment)
        )}
      </Card>
    </>
  );
}
