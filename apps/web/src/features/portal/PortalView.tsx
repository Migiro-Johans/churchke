'use client';

import React from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Grid,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography
} from 'antd';
import type { TableProps } from 'antd';
import {
  CalendarOutlined,
  DollarOutlined,
  DownloadOutlined,
  HeartOutlined,
  MailOutlined,
  PlusOutlined,
  SyncOutlined
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { formatCurrency, formatDate, contributionStatusColor } from '@/lib/format';
import {
  createPortalRequest,
  createRecurring,
  emailMyReceipt,
  giveOnce,
  loadMyContributions,
  loadMyPledges,
  loadMyRecurring,
  loadMyRequests,
  loadPortalFunds,
  updateRecurring,
  type CreateRecurringInput,
  type GiveOnceInput,
  type PortalContribution,
  type PortalRequest,
  type RecurringGift
} from './api';
import { downloadReceiptPdf } from './receipt';
import { RequestDrawer, type RequestFormValues } from './RequestDrawer';

const { Title, Paragraph, Text } = Typography;

const REQUEST_TYPE_LABELS: Record<string, string> = {
  VISITATION: 'Home Visitation',
  PASTORAL_VISIT: 'Pastoral Visit',
  PRAYER: 'Prayer',
  COUNSELING: 'Counseling',
  OTHER: 'Other'
};

const GIVE_CHANNELS = [
  { label: 'M-Pesa', value: 'MPESA' },
  { label: 'Card', value: 'CARD' },
  { label: 'Online', value: 'ONLINE' }
];

const FREQUENCIES = [
  { label: 'Weekly', value: 'WEEKLY' },
  { label: 'Fortnightly', value: 'FORTNIGHTLY' },
  { label: 'Monthly', value: 'MONTHLY' },
  { label: 'Quarterly', value: 'QUARTERLY' },
  { label: 'Annually', value: 'ANNUALLY' }
];

const FREQUENCY_LABELS: Record<string, string> = Object.fromEntries(FREQUENCIES.map((f) => [f.value, f.label]));

function recurringStatusColor(status: string): string {
  if (status === 'ACTIVE') return 'green';
  if (status === 'PAUSED') return 'gold';
  return 'default';
}

function requestStatusColor(status: string): string {
  if (status === 'COMPLETED' || status === 'SCHEDULED') return 'green';
  if (status === 'CANCELLED' || status === 'DECLINED') return 'red';
  if (status === 'IN_PROGRESS') return 'blue';
  return 'gold';
}

export default function PortalView() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const currentUser = useAppStore((s) => s.currentUser);
  const queryClient = useQueryClient();
  const [form] = Form.useForm<RequestFormValues>();
  const [giveForm] = Form.useForm<GiveOnceInput>();
  const [recurringForm] = Form.useForm<CreateRecurringInput>();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [giveOpen, setGiveOpen] = React.useState(false);
  const [recurringOpen, setRecurringOpen] = React.useState(false);

  const contributionsQuery = useQuery({
    queryKey: ['portal', 'contributions'],
    queryFn: loadMyContributions
  });

  const fundsQuery = useQuery({ queryKey: ['portal', 'funds'], queryFn: loadPortalFunds });
  const recurringQuery = useQuery({ queryKey: ['portal', 'recurring'], queryFn: loadMyRecurring });

  const pledgesQuery = useQuery({
    queryKey: ['portal', 'pledges'],
    queryFn: loadMyPledges
  });

  const requestsQuery = useQuery({
    queryKey: ['portal', 'requests'],
    queryFn: loadMyRequests
  });

  const receiptMutation = useMutation({
    mutationFn: (contributionId: string) => emailMyReceipt(contributionId),
    onSuccess: (data) => {
      message.success(data?.message ?? 'Your receipt is on its way');
    },
    onError: () => {
      message.error('Could not send your receipt. Please try again.');
    }
  });

  const giveMutation = useMutation({
    mutationFn: (input: GiveOnceInput) => giveOnce(input),
    onSuccess: async () => {
      message.success('Thank you! Your gift has been received.');
      setGiveOpen(false);
      giveForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['portal', 'contributions'] });
    },
    onError: () => message.error('We could not process your gift. Please try again.')
  });

  const createRecurringMutation = useMutation({
    mutationFn: (input: CreateRecurringInput) => createRecurring(input),
    onSuccess: async () => {
      message.success('Recurring gift set up.');
      setRecurringOpen(false);
      recurringForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['portal', 'recurring'] });
    },
    onError: () => message.error('Could not set up the recurring gift.')
  });

  const updateRecurringMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' | 'CANCELLED' }) => updateRecurring(id, status),
    onSuccess: async () => {
      message.success('Recurring gift updated.');
      await queryClient.invalidateQueries({ queryKey: ['portal', 'recurring'] });
    },
    onError: () => message.error('Could not update the recurring gift.')
  });

  const createRequestMutation = useMutation({
    mutationFn: createPortalRequest,
    onSuccess: async () => {
      message.success('Request sent. Our team will be in touch soon.');
      setDrawerOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['portal', 'requests'] });
    },
    onError: () => {
      message.error('Could not send your request. Please try again.');
    }
  });

  const handleDownloadReceipt = (row: PortalContribution) => {
    try {
      downloadReceiptPdf(row, {
        churchName: currentUser?.tenant?.name ?? 'Church',
        memberName: currentUser?.name ?? 'Member'
      });
    } catch {
      message.error('Could not generate the receipt. Please try again.');
    }
  };

  const handleSubmit = (values: RequestFormValues) => {
    createRequestMutation.mutate({
      type: values.type,
      subject: values.subject,
      details: values.details,
      preferredDate: values.preferredDate ? values.preferredDate.toISOString() : undefined
    });
  };

  const contributions = contributionsQuery.data ?? [];
  const pledges = pledgesQuery.data ?? [];
  const requests = requestsQuery.data ?? [];
  const recurringGifts = recurringQuery.data ?? [];
  const fundOptions = (fundsQuery.data ?? []).map((fund) => ({ label: fund.name, value: fund.id }));

  const totalGiven = contributions.reduce((sum, row) => sum + Number(row.amount ?? 0), 0);

  const contributionColumns: TableProps<PortalContribution>['columns'] = [
    { title: 'Fund', dataIndex: 'fund' },
    {
      title: 'Amount',
      dataIndex: 'amount',
      align: 'right',
      render: (amount: number) => formatCurrency(amount)
    },
    { title: 'Channel', dataIndex: 'channel', responsive: ['md'] },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => <Tag color={contributionStatusColor(status)}>{status}</Tag>
    },
    { title: 'Receipt No.', dataIndex: 'receiptNumber', responsive: ['lg'], render: (value?: string) => value ?? '—' },
    {
      title: 'Date',
      dataIndex: 'contributionAt',
      render: (value: string) => formatDate(value)
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, row) =>
        row.status === 'RECEIPTED' ? (
          <Space size={8} wrap>
            <Button
              size="small"
              type="primary"
              icon={<DownloadOutlined />}
              onClick={() => handleDownloadReceipt(row)}
            >
              Download
            </Button>
            <Button
              size="small"
              icon={<MailOutlined />}
              loading={receiptMutation.isPending && receiptMutation.variables === row.id}
              onClick={() => receiptMutation.mutate(row.id)}
            >
              Email/SMS
            </Button>
          </Space>
        ) : null
    }
  ];

  const requestColumns: TableProps<PortalRequest>['columns'] = [
    {
      title: 'Type',
      dataIndex: 'type',
      render: (type: string) => REQUEST_TYPE_LABELS[type] ?? type
    },
    { title: 'Subject', dataIndex: 'subject', responsive: ['md'] },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status: string) => <Tag color={requestStatusColor(status)}>{status}</Tag>
    },
    {
      title: 'Preferred',
      dataIndex: 'preferredDate',
      responsive: ['md'],
      render: (value?: string) => (value ? formatDate(value) : '—')
    },
    {
      title: 'Scheduled',
      dataIndex: 'scheduledAt',
      render: (value?: string) => (value ? formatDate(value) : '—')
    }
  ];

  const greetingName = currentUser?.name ?? 'friend';

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card className="section" style={{ background: 'linear-gradient(135deg, #f6ffed 0%, #fffbe6 100%)' }}>
        <Space direction="vertical" size={4}>
          <Title level={isMobile ? 4 : 3} style={{ marginBottom: 0 }}>
            <HeartOutlined style={{ color: '#eb2f96', marginRight: 8 }} />
            Welcome back, {greetingName}
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            This is your space to track your giving, your pledges, and to reach out to our pastoral team.
          </Paragraph>
        </Space>
      </Card>

      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="My Total Giving" value={formatCurrency(totalGiven)} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="My Pledges" value={pledges.length} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Open Requests" value={requests.filter((r) => r.status === 'PENDING' || r.status === 'SCHEDULED').length} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="My Giving"
        extra={
          <Button
            type="primary"
            icon={<DollarOutlined />}
            onClick={() => {
              giveForm.resetFields();
              giveForm.setFieldsValue({ channel: 'MPESA' });
              setGiveOpen(true);
            }}
          >
            Give Now
          </Button>
        }
      >
        {contributionsQuery.isLoading ? (
          <Skeleton active />
        ) : contributionsQuery.isError ? (
          <Empty description="We couldn't load your giving right now." />
        ) : (
          <Table
            rowKey="id"
            columns={contributionColumns}
            dataSource={contributions}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 760 }}
            size={isMobile ? 'small' : 'middle'}
            locale={{ emptyText: <Empty description="No giving recorded yet. Thank you for your faithfulness!" /> }}
          />
        )}
      </Card>

      <Card
        className="section"
        title={
          <span>
            <SyncOutlined style={{ marginRight: 8 }} />
            Recurring Giving
          </span>
        }
        extra={
          <Button
            icon={<PlusOutlined />}
            onClick={() => {
              recurringForm.resetFields();
              recurringForm.setFieldsValue({ channel: 'MPESA', frequency: 'MONTHLY' });
              setRecurringOpen(true);
            }}
          >
            Set up recurring
          </Button>
        }
      >
        {recurringQuery.isLoading ? (
          <Skeleton active />
        ) : recurringGifts.length === 0 ? (
          <Empty description="No recurring gifts. Set one up to give automatically." />
        ) : (
          <List
            itemLayout="horizontal"
            dataSource={recurringGifts}
            renderItem={(gift: RecurringGift) => (
              <List.Item
                actions={
                  gift.status === 'CANCELLED'
                    ? []
                    : [
                        gift.status === 'ACTIVE' ? (
                          <Button
                            key="pause"
                            size="small"
                            onClick={() => updateRecurringMutation.mutate({ id: gift.id, status: 'PAUSED' })}
                          >
                            Pause
                          </Button>
                        ) : (
                          <Button
                            key="resume"
                            size="small"
                            onClick={() => updateRecurringMutation.mutate({ id: gift.id, status: 'ACTIVE' })}
                          >
                            Resume
                          </Button>
                        ),
                        <Popconfirm
                          key="cancel"
                          title="Cancel this recurring gift?"
                          onConfirm={() => updateRecurringMutation.mutate({ id: gift.id, status: 'CANCELLED' })}
                        >
                          <Button size="small" danger>
                            Cancel
                          </Button>
                        </Popconfirm>
                      ]
                }
              >
                <List.Item.Meta
                  title={
                    <Space wrap>
                      <Text strong>{formatCurrency(gift.amount)}</Text>
                      <Text type="secondary">{gift.fund}</Text>
                      <Tag color={recurringStatusColor(gift.status)}>{gift.status}</Tag>
                    </Space>
                  }
                  description={`${FREQUENCY_LABELS[gift.frequency] ?? gift.frequency} · ${gift.channel} · next ${formatDate(gift.nextRunDate)}`}
                />
              </List.Item>
            )}
          />
        )}
      </Card>

      <Card className="section" title="My Pledges">
        {pledgesQuery.isLoading ? (
          <Skeleton active />
        ) : pledgesQuery.isError ? (
          <Empty description="We couldn't load your pledges right now." />
        ) : pledges.length === 0 ? (
          <Empty description="You have no active pledges." />
        ) : (
          <List
            itemLayout="horizontal"
            dataSource={pledges}
            renderItem={(pledge) => (
              <List.Item>
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Space style={{ justifyContent: 'space-between', width: '100%' }} wrap>
                    <Text strong>{pledge.fund}</Text>
                    <Text type="secondary">
                      {formatCurrency(pledge.fulfilled)} of {formatCurrency(pledge.amount)}
                    </Text>
                  </Space>
                  <Progress percent={Math.round(pledge.progressPct ?? 0)} status={pledge.progressPct >= 100 ? 'success' : 'active'} />
                </Space>
              </List.Item>
            )}
          />
        )}
      </Card>

      <Card
        className="section"
        title="Request a Visit / See a Pastor"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
            New Request
          </Button>
        }
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            <CalendarOutlined style={{ marginRight: 8 }} />
            Need prayer, counseling, or a home visit? Let us know and a member of our pastoral team will reach out.
          </Paragraph>
          <Button icon={<HeartOutlined />} onClick={() => setDrawerOpen(true)}>
            Reach out to a pastor
          </Button>
        </Space>
      </Card>

      <Card className="section" title="My Requests">
        {requestsQuery.isLoading ? (
          <Skeleton active />
        ) : requestsQuery.isError ? (
          <Empty description="We couldn't load your requests right now." />
        ) : (
          <Table
            rowKey="id"
            columns={requestColumns}
            dataSource={requests}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 600 }}
            size={isMobile ? 'small' : 'middle'}
            locale={{ emptyText: <Empty description="You haven't made any requests yet." /> }}
          />
        )}
      </Card>

      <Modal
        title="Give Now"
        open={giveOpen}
        okText="Give"
        confirmLoading={giveMutation.isPending}
        onCancel={() => setGiveOpen(false)}
        onOk={() => giveForm.submit()}
      >
        <Form form={giveForm} layout="vertical" onFinish={(values) => giveMutation.mutate(values)}>
          <Form.Item label="Fund" name="fundId" rules={[{ required: true, message: 'Select a fund' }]}>
            <Select options={fundOptions} loading={fundsQuery.isLoading} placeholder="Where would you like to give?" />
          </Form.Item>
          <Form.Item label="Amount" name="amount" rules={[{ required: true, message: 'Enter an amount' }]}>
            <InputNumber min={1} style={{ width: '100%' }} placeholder="1000" />
          </Form.Item>
          <Form.Item label="Method" name="channel" rules={[{ required: true, message: 'Select a method' }]}>
            <Select options={GIVE_CHANNELS} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Set up Recurring Giving"
        open={recurringOpen}
        okText="Set up"
        confirmLoading={createRecurringMutation.isPending}
        onCancel={() => setRecurringOpen(false)}
        onOk={() => recurringForm.submit()}
      >
        <Form form={recurringForm} layout="vertical" onFinish={(values) => createRecurringMutation.mutate(values)}>
          <Form.Item label="Fund" name="fundId" rules={[{ required: true, message: 'Select a fund' }]}>
            <Select options={fundOptions} loading={fundsQuery.isLoading} />
          </Form.Item>
          <Form.Item label="Amount" name="amount" rules={[{ required: true, message: 'Enter an amount' }]}>
            <InputNumber min={1} style={{ width: '100%' }} placeholder="1000" />
          </Form.Item>
          <Form.Item label="Frequency" name="frequency" rules={[{ required: true, message: 'Select a frequency' }]}>
            <Select options={FREQUENCIES} />
          </Form.Item>
          <Form.Item label="Method" name="channel" rules={[{ required: true, message: 'Select a method' }]}>
            <Select options={GIVE_CHANNELS} />
          </Form.Item>
        </Form>
      </Modal>

      <RequestDrawer
        form={form}
        open={drawerOpen}
        width={isMobile ? '100%' : 420}
        loading={createRequestMutation.isPending}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleSubmit}
      />
    </Space>
  );
}
