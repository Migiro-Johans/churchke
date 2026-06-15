'use client';

import React from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Form,
  Grid,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  message
} from 'antd';
import { SendOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import { formatDate } from '@/lib/format';
import {
  loadBroadcasts,
  loadSegments,
  sendBroadcast,
  type BroadcastPayload,
  type CommunicationChannel
} from './api';
import { buildBroadcastColumns, channelColor } from './columns';

const CHANNEL_OPTIONS: Array<{ label: string; value: CommunicationChannel }> = [
  { label: 'Email', value: 'EMAIL' },
  { label: 'SMS', value: 'SMS' },
  { label: 'WhatsApp', value: 'WHATSAPP' },
  { label: 'Push', value: 'PUSH' }
];

const BROADCAST_ROLES = ['church_admin', 'district_pastor', 'department_leader'];

type ComposeFormValues = {
  channel: CommunicationChannel;
  segment: string;
  subject?: string;
  body: string;
};

export default function CommunicationsView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const queryClient = useQueryClient();
  const [form] = Form.useForm<ComposeFormValues>();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const channel = Form.useWatch('channel', form);

  const currentUser = useAppStore((s) => s.currentUser);
  const roles = currentUser?.roles ?? [];
  const canBroadcast = hasAnyRole(roles, BROADCAST_ROLES);

  const segmentsQuery = useQuery({ queryKey: ['communications', 'segments'], queryFn: loadSegments });
  const broadcastsQuery = useQuery({ queryKey: ['communications', 'list'], queryFn: loadBroadcasts });

  const sendMutation = useMutation({
    mutationFn: (payload: BroadcastPayload) => sendBroadcast(payload),
    onSuccess: (result) => {
      message.success(`Broadcast sent — ${result.delivered} delivered, ${result.skipped} skipped`);
      setDrawerOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['communications', 'list'] });
    },
    onError: () => {
      message.error('Failed to send broadcast');
    }
  });

  const segmentOptions = (segmentsQuery.data ?? []).map((option) => ({
    label: `${option.label} (${option.count})`,
    value: option.segment
  }));

  const broadcasts = broadcastsQuery.data ?? [];
  const columns = buildBroadcastColumns();

  const openDrawer = () => {
    form.resetFields();
    setDrawerOpen(true);
  };

  const onSubmit = (values: ComposeFormValues) => {
    const payload: BroadcastPayload = {
      channel: values.channel,
      segment: values.segment,
      body: values.body,
      ...(values.channel === 'EMAIL' && values.subject ? { subject: values.subject } : {})
    };
    sendMutation.mutate(payload);
  };

  const totalDelivered = broadcasts.reduce((sum, row) => sum + row.sent, 0);
  const totalRecipients = broadcasts.reduce((sum, row) => sum + row.total, 0);

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Broadcasts Sent" value={broadcasts.length} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Messages Delivered" value={totalDelivered} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Total Recipients" value={totalRecipients} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="Compose Broadcast"
        extra={
          <Button type="primary" icon={<SendOutlined />} disabled={!canBroadcast} onClick={openDrawer}>
            New Broadcast
          </Button>
        }
      >
        {canBroadcast ? (
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <span>Send a message to a member segment across email, SMS, WhatsApp, or push.</span>
            <Space wrap>
              {CHANNEL_OPTIONS.map((option) => (
                <Tag key={option.value} color={channelColor(option.value)}>
                  {option.label}
                </Tag>
              ))}
            </Space>
          </Space>
        ) : (
          <Alert
            type="info"
            showIcon
            message="Read-only access"
            description="Broadcasting is available to church admins, district pastors, and department leaders."
          />
        )}
      </Card>

      <Card className="section" title="Recent Broadcasts">
        {broadcastsQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : broadcasts.length === 0 ? (
          <Empty description="No broadcasts yet" />
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={broadcasts}
            loading={broadcastsQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 640 }}
            size={isMobile ? 'small' : 'middle'}
          />
        )}
      </Card>

      <Drawer
        title="Compose Broadcast"
        width={isMobile ? '100%' : 480}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Form form={form} layout="vertical" initialValues={{ channel: 'EMAIL' }} onFinish={onSubmit}>
          <Form.Item label="Channel" name="channel" rules={[{ required: true, message: 'Select a channel' }]}>
            <Select options={CHANNEL_OPTIONS} />
          </Form.Item>
          <Form.Item label="Target Segment" name="segment" rules={[{ required: true, message: 'Select a segment' }]}>
            <Select
              options={segmentOptions}
              loading={segmentsQuery.isLoading}
              placeholder="Choose who receives this"
              notFoundContent={segmentsQuery.isLoading ? <Skeleton active paragraph={false} /> : 'No segments'}
            />
          </Form.Item>
          {channel === 'EMAIL' && (
            <Form.Item label="Subject" name="subject" rules={[{ required: true, message: 'Enter a subject' }]}>
              <Input placeholder="Sunday service reminder" />
            </Form.Item>
          )}
          <Form.Item label="Message" name="body" rules={[{ required: true, message: 'Enter a message' }]}>
            <Input.TextArea rows={6} placeholder="Type your message…" />
          </Form.Item>
          <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={sendMutation.isPending} block>
            Send Broadcast
          </Button>
        </Form>
      </Drawer>
    </>
  );
}
