'use client';

import React from 'react';
import {
  App,
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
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
import { PlusOutlined, TeamOutlined, UsergroupAddOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { can } from '@/lib/permissions';
import { loadMembers, loadOrgUnits } from '@/lib/api';
import {
  addGroupMember,
  createGroup,
  deleteGroup,
  loadGroupMembers,
  loadGroups,
  removeGroupMember,
  type CreateGroupInput,
  type GroupRecord
} from './api';

const { Title, Paragraph, Text } = Typography;

const GROUP_TYPES = [
  { label: 'Small Group', value: 'SMALL_GROUP' },
  { label: 'Cell Group', value: 'CELL' },
  { label: 'Bible Study', value: 'BIBLE_STUDY' },
  { label: 'Sunday School', value: 'SUNDAY_SCHOOL' },
  { label: 'Ministry', value: 'MINISTRY' },
  { label: 'Fellowship', value: 'FELLOWSHIP' },
  { label: 'Youth', value: 'YOUTH' },
  { label: 'Prayer', value: 'PRAYER' }
];

const TYPE_LABELS: Record<string, string> = Object.fromEntries(GROUP_TYPES.map((t) => [t.value, t.label]));

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'].map((d) => ({
  label: d.charAt(0) + d.slice(1).toLowerCase(),
  value: d
}));

const MEMBER_ROLES = [
  { label: 'Member', value: 'MEMBER' },
  { label: 'Co-leader', value: 'COLEADER' },
  { label: 'Leader', value: 'LEADER' }
];

function formatMeeting(group: GroupRecord): string {
  const day = group.meetingDay ? group.meetingDay.charAt(0) + group.meetingDay.slice(1).toLowerCase() : '';
  if (day && group.meetingTime) return `${day} · ${group.meetingTime}`;
  return day || group.meetingTime || '—';
}

export default function GroupsView() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const queryClient = useQueryClient();
  const currentUser = useAppStore((s) => s.currentUser);
  const canManage = can(currentUser, 'groups:write');

  const [form] = Form.useForm<CreateGroupInput>();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [activeGroup, setActiveGroup] = React.useState<GroupRecord | null>(null);
  const [addMemberId, setAddMemberId] = React.useState<string | undefined>();
  const [addMemberRole, setAddMemberRole] = React.useState('MEMBER');

  const groupsQuery = useQuery({ queryKey: ['groups'], queryFn: loadGroups });
  const orgUnitsQuery = useQuery({ queryKey: ['orgUnits'], queryFn: loadOrgUnits });
  const membersQuery = useQuery({ queryKey: ['members', ''], queryFn: () => loadMembers('') });
  const groupMembersQuery = useQuery({
    queryKey: ['group-members', activeGroup?.id],
    queryFn: () => loadGroupMembers(activeGroup!.id),
    enabled: Boolean(activeGroup)
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateGroupInput) => createGroup(input),
    onSuccess: async () => {
      message.success('Group created');
      setDrawerOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
    onError: () => message.error('Could not create group')
  });

  const deleteMutation = useMutation({
    mutationFn: (groupId: string) => deleteGroup(groupId),
    onSuccess: async () => {
      message.success('Group deleted');
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
    onError: () => message.error('Could not delete group')
  });

  const addMemberMutation = useMutation({
    mutationFn: ({ groupId, memberId, role }: { groupId: string; memberId: string; role: string }) =>
      addGroupMember(groupId, memberId, role),
    onSuccess: async () => {
      message.success('Member added');
      setAddMemberId(undefined);
      setAddMemberRole('MEMBER');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['group-members', activeGroup?.id] }),
        queryClient.invalidateQueries({ queryKey: ['groups'] })
      ]);
    },
    onError: () => message.error('Could not add member')
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ groupId, memberId }: { groupId: string; memberId: string }) => removeGroupMember(groupId, memberId),
    onSuccess: async () => {
      message.success('Member removed');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['group-members', activeGroup?.id] }),
        queryClient.invalidateQueries({ queryKey: ['groups'] })
      ]);
    },
    onError: () => message.error('Could not remove member')
  });

  const groups = groupsQuery.data ?? [];
  const orgUnitOptions = (orgUnitsQuery.data ?? []).map((unit) => ({ label: `${unit.code} - ${unit.name}`, value: unit.id }));
  const memberOptions = (membersQuery.data ?? []).map((m) => ({ label: `${m.fullName} (${m.memberNumber})`, value: m.id }));
  const defaultOrgUnitId = orgUnitsQuery.data?.[0]?.id;

  const totalMemberships = groups.reduce((sum, group) => sum + group.memberCount, 0);
  const activeCount = groups.filter((group) => group.isActive).length;

  const columns: TableProps<GroupRecord>['columns'] = [
    { title: 'Group', dataIndex: 'name', render: (name: string, row) => <Text strong>{name}</Text> },
    { title: 'Type', dataIndex: 'type', responsive: ['md'], render: (type: string) => <Tag>{TYPE_LABELS[type] ?? type}</Tag> },
    { title: 'Meets', key: 'meets', responsive: ['lg'], render: (_, row) => formatMeeting(row) },
    { title: 'Leader', dataIndex: 'leaderName', responsive: ['md'], render: (value?: string | null) => value ?? '—' },
    { title: 'Members', dataIndex: 'memberCount', align: 'right' },
    {
      title: 'Status',
      dataIndex: 'isActive',
      render: (isActive: boolean) => <Tag color={isActive ? 'green' : 'default'}>{isActive ? 'Active' : 'Inactive'}</Tag>
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, row) => (
        <Space size={8} wrap>
          <Button size="small" icon={<UsergroupAddOutlined />} onClick={() => setActiveGroup(row)}>
            Members
          </Button>
          {canManage && (
            <Popconfirm title="Delete this group?" onConfirm={() => deleteMutation.mutate(row.id)}>
              <Button size="small" danger>
                Delete
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  const memberColumns: TableProps<NonNullable<typeof groupMembersQuery.data>[number]>['columns'] = [
    { title: 'Name', dataIndex: 'fullName' },
    { title: 'Member No.', dataIndex: 'memberNumber', responsive: ['md'] },
    {
      title: 'Role',
      dataIndex: 'role',
      render: (role: string) => <Tag color={role === 'LEADER' ? 'blue' : role === 'COLEADER' ? 'geekblue' : 'default'}>{role}</Tag>
    },
    {
      title: '',
      key: 'remove',
      align: 'right',
      render: (_, row) =>
        canManage ? (
          <Button
            size="small"
            danger
            loading={removeMemberMutation.isPending}
            onClick={() => activeGroup && removeMemberMutation.mutate({ groupId: activeGroup.id, memberId: row.memberId })}
          >
            Remove
          </Button>
        ) : null
    }
  ];

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ type: 'SMALL_GROUP', orgUnitId: defaultOrgUnitId });
    setDrawerOpen(true);
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card className="section">
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Title level={isMobile ? 4 : 3} style={{ marginBottom: 0 }}>
            <TeamOutlined style={{ marginRight: 8 }} />
            Groups & Small Groups
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Cell groups, Bible studies, classes and ministries — where members connect beyond the weekend service.
          </Paragraph>
        </Space>
      </Card>

      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Groups" value={groups.length} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Active" value={activeCount} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Total Memberships" value={totalMemberships} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="All Groups"
        extra={
          canManage ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              New Group
            </Button>
          ) : null
        }
      >
        {groupsQuery.isLoading ? (
          <Skeleton active />
        ) : groupsQuery.isError ? (
          <Empty description="We couldn't load groups right now." />
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={groups}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 720 }}
            size={isMobile ? 'small' : 'middle'}
            locale={{ emptyText: <Empty description="No groups yet. Create your first small group." /> }}
          />
        )}
      </Card>

      <Drawer
        title="New Group"
        width={isMobile ? '100%' : 460}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item label="Name" name="name" rules={[{ required: true, message: 'Enter a group name' }]}>
            <Input placeholder="Bethel Cell Group" />
          </Form.Item>
          <Form.Item label="Type" name="type" rules={[{ required: true, message: 'Select a type' }]}>
            <Select options={GROUP_TYPES} />
          </Form.Item>
          <Form.Item label="Church / Org Unit" name="orgUnitId" rules={[{ required: true, message: 'Select an org unit' }]}>
            <Select options={orgUnitOptions} loading={orgUnitsQuery.isLoading} />
          </Form.Item>
          <Form.Item label="Leader" name="leaderId">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={memberOptions}
              loading={membersQuery.isLoading}
              placeholder="Select a leader (optional)"
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Meeting Day" name="meetingDay">
                <Select allowClear options={DAYS} placeholder="Day" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Meeting Time" name="meetingTime">
                <Input placeholder="18:30" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Location" name="location">
            <Input placeholder="Fellowship Hall" />
          </Form.Item>
          <Form.Item label="Capacity" name="capacity">
            <InputNumber min={1} style={{ width: '100%' }} placeholder="Optional" />
          </Form.Item>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={3} placeholder="What is this group about?" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={createMutation.isPending} block>
            Create Group
          </Button>
        </Form>
      </Drawer>

      <Modal
        title={activeGroup ? `${activeGroup.name} — Members` : 'Members'}
        open={Boolean(activeGroup)}
        onCancel={() => setActiveGroup(null)}
        footer={null}
        width={isMobile ? '100%' : 640}
      >
        {canManage && (
          <Space.Compact style={{ width: '100%', marginBottom: 12 }}>
            <Select
              style={{ flex: 1 }}
              showSearch
              optionFilterProp="label"
              placeholder="Add a member"
              value={addMemberId}
              onChange={setAddMemberId}
              options={memberOptions}
              loading={membersQuery.isLoading}
            />
            <Select style={{ width: 130 }} value={addMemberRole} onChange={setAddMemberRole} options={MEMBER_ROLES} />
            <Button
              type="primary"
              disabled={!addMemberId}
              loading={addMemberMutation.isPending}
              onClick={() =>
                activeGroup &&
                addMemberId &&
                addMemberMutation.mutate({ groupId: activeGroup.id, memberId: addMemberId, role: addMemberRole })
              }
            >
              Add
            </Button>
          </Space.Compact>
        )}
        <Table
          rowKey="memberId"
          size="small"
          loading={groupMembersQuery.isLoading}
          columns={memberColumns}
          dataSource={groupMembersQuery.data ?? []}
          pagination={false}
          locale={{ emptyText: <Empty description="No members yet." /> }}
        />
      </Modal>
    </Space>
  );
}
