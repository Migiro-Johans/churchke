'use client';

import React from 'react';
import {
  App,
  Button,
  Empty,
  Popconfirm,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography
} from 'antd';
import type { TableProps } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDepartmentMember,
  loadDepartmentMembers,
  loadMembers,
  removeDepartmentMember,
  type DepartmentMember
} from './api';
import { deptRoleColor } from './constants';

const { Text } = Typography;

type MembersTabProps = {
  departmentId: string;
  canManage: boolean;
  isMobile: boolean;
};

export function MembersTab({ departmentId, canManage, isMobile }: MembersTabProps) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [selectedMemberId, setSelectedMemberId] = React.useState<string | undefined>(undefined);

  const membersQuery = useQuery({
    queryKey: ['departments', departmentId, 'members'],
    queryFn: () => loadDepartmentMembers(departmentId)
  });
  const directoryQuery = useQuery({ queryKey: ['departments', 'member-directory'], queryFn: loadMembers });

  const current = membersQuery.data ?? [];
  const assignedIds = new Set(current.map((row) => row.memberId));
  const directoryOptions = (directoryQuery.data ?? [])
    .filter((member) => !assignedIds.has(member.id))
    .map((member) => ({ label: `${member.fullName} (${member.memberNumber})`, value: member.id }));

  const addMutation = useMutation({
    mutationFn: (memberId: string) => addDepartmentMember(departmentId, { memberId }),
    onSuccess: () => {
      message.success('Member added to department');
      setSelectedMemberId(undefined);
      queryClient.invalidateQueries({ queryKey: ['departments', departmentId, 'members'] });
      queryClient.invalidateQueries({ queryKey: ['departments', 'list'] });
    },
    onError: () => message.error('Failed to add member')
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeDepartmentMember(departmentId, memberId),
    onSuccess: () => {
      message.success('Member removed');
      queryClient.invalidateQueries({ queryKey: ['departments', departmentId, 'members'] });
      queryClient.invalidateQueries({ queryKey: ['departments', 'list'] });
    },
    onError: () => message.error('Failed to remove member')
  });

  const columns: TableProps<DepartmentMember>['columns'] = [
    { title: 'Name', dataIndex: ['member', 'fullName'] },
    { title: 'Member No.', dataIndex: ['member', 'memberNumber'], width: 130, responsive: ['md'] },
    { title: 'Phone', dataIndex: ['member', 'phone'], responsive: ['lg'] },
    {
      title: 'Role',
      dataIndex: 'role',
      width: 120,
      render: (role: DepartmentMember['role']) => <Tag color={deptRoleColor(role)}>{role}</Tag>
    }
  ];

  if (canManage) {
    columns.push({
      title: '',
      key: 'actions',
      width: 60,
      align: 'right',
      render: (_, row) => (
        <Popconfirm title="Remove this member?" onConfirm={() => removeMutation.mutate(row.memberId)}>
          <Button
            size="small"
            type="text"
            danger
            icon={<DeleteOutlined />}
            loading={removeMutation.isPending && removeMutation.variables === row.memberId}
          />
        </Popconfirm>
      )
    });
  }

  if (membersQuery.isLoading) {
    return <Skeleton active paragraph={{ rows: 4 }} />;
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {canManage && (
        <Space wrap style={{ width: '100%' }}>
          <Select
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 260 }}
            placeholder="Select a member to add"
            value={selectedMemberId}
            options={directoryOptions}
            loading={directoryQuery.isLoading}
            onChange={(value) => setSelectedMemberId(value)}
            notFoundContent={directoryQuery.isLoading ? <Skeleton active paragraph={false} /> : 'No members'}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            disabled={!selectedMemberId}
            loading={addMutation.isPending}
            onClick={() => selectedMemberId && addMutation.mutate(selectedMemberId)}
          >
            Add Member
          </Button>
        </Space>
      )}
      {current.length === 0 ? (
        <Empty description="No members in this department yet" />
      ) : (
        <>
          <Text type="secondary">{current.length} members</Text>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={current}
            loading={membersQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 520 }}
            size={isMobile ? 'small' : 'middle'}
          />
        </>
      )}
    </Space>
  );
}
