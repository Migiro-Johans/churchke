'use client';

import React from 'react';
import {
  Button,
  Card,
  Col,
  Empty,
  Form,
  Grid,
  InputNumber,
  Popconfirm,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message
} from 'antd';
import type { TableProps } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import { formatCurrency } from '@/lib/format';
import {
  createDepartment,
  deleteDepartment,
  loadDepartments,
  loadMembers,
  loadOrgUnits,
  type CreateDepartmentInput,
  type DepartmentSummary
} from './api';
import { DepartmentFormDrawer, type DepartmentFormValues } from './DepartmentFormDrawer';
import { MembersTab } from './MembersTab';
import { ActivitiesTab } from './ActivitiesTab';
import { BudgetTab } from './BudgetTab';

const { Text } = Typography;

const MANAGE_ROLES = ['church_admin', 'department_leader'];
const ADMIN_ROLES = ['church_admin'];
const DEFAULT_CHURCH_YEAR = 2026;

export default function DepartmentsView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const drawerWidth = isMobile ? '100%' : 480;
  const queryClient = useQueryClient();
  const [form] = Form.useForm<DepartmentFormValues>();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [churchYear, setChurchYear] = React.useState<number>(DEFAULT_CHURCH_YEAR);

  const currentUser = useAppStore((s) => s.currentUser);
  const roles = currentUser?.roles ?? [];
  const canManage = hasAnyRole(roles, MANAGE_ROLES);
  const canCreate = hasAnyRole(roles, ADMIN_ROLES);

  const departmentsQuery = useQuery({ queryKey: ['departments', 'list'], queryFn: loadDepartments });
  const orgUnitsQuery = useQuery({ queryKey: ['departments', 'org-units'], queryFn: loadOrgUnits, enabled: drawerOpen });
  const membersQuery = useQuery({ queryKey: ['departments', 'member-directory'], queryFn: loadMembers, enabled: drawerOpen });

  const departments = departmentsQuery.data ?? [];
  const selected = departments.find((dept) => dept.id === selectedId) ?? null;

  const createMutation = useMutation({
    mutationFn: (input: CreateDepartmentInput) => createDepartment(input),
    onSuccess: () => {
      message.success('Department created');
      setDrawerOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['departments', 'list'] });
    },
    onError: () => message.error('Failed to create department')
  });

  const deleteMutation = useMutation({
    mutationFn: (departmentId: string) => deleteDepartment(departmentId),
    onSuccess: (_result, departmentId) => {
      message.success('Department deleted');
      if (selectedId === departmentId) {
        setSelectedId(null);
      }
      queryClient.invalidateQueries({ queryKey: ['departments', 'list'] });
    },
    onError: () => message.error('Failed to delete department')
  });

  const openDrawer = () => {
    form.resetFields();
    setDrawerOpen(true);
  };

  const onSubmit = (values: DepartmentFormValues) => {
    createMutation.mutate({
      name: values.name,
      orgUnitId: values.orgUnitId,
      objectives: values.objectives,
      budget: values.budget,
      leaderId: values.leaderId
    });
  };

  const orgUnitOptions = (orgUnitsQuery.data ?? []).map((unit) => ({ label: unit.name, value: unit.id }));
  const memberOptions = (membersQuery.data ?? []).map((member) => ({
    label: `${member.fullName} (${member.memberNumber})`,
    value: member.id
  }));

  const totalBudget = departments.reduce((sum, dept) => sum + Number(dept.budget), 0);
  const totalMembers = departments.reduce((sum, dept) => sum + dept.memberCount, 0);

  const columns: TableProps<DepartmentSummary>['columns'] = [
    { title: 'Department', dataIndex: 'name' },
    {
      title: 'Leader',
      dataIndex: ['leader', 'fullName'],
      responsive: ['md'],
      render: (_, row) => row.leader?.fullName ?? <Text type="secondary">Unassigned</Text>
    },
    {
      title: 'Budget',
      dataIndex: 'budget',
      width: 140,
      align: 'right',
      render: (value: string) => formatCurrency(value)
    },
    {
      title: 'Members',
      dataIndex: 'memberCount',
      width: 100,
      align: 'center',
      responsive: ['sm'],
      render: (value: number) => <Tag color="blue">{value}</Tag>
    },
    {
      title: 'Activities',
      dataIndex: 'activityCount',
      width: 100,
      align: 'center',
      responsive: ['sm'],
      render: (value: number) => <Tag color="purple">{value}</Tag>
    }
  ];

  if (canCreate) {
    columns.push({
      title: '',
      key: 'actions',
      width: 60,
      align: 'right',
      render: (_, row) => (
        <Popconfirm
          title="Delete this department?"
          description="This removes its members and activities."
          onConfirm={(event) => {
            event?.stopPropagation();
            deleteMutation.mutate(row.id);
          }}
          onCancel={(event) => event?.stopPropagation()}
        >
          <Button
            size="small"
            type="text"
            danger
            icon={<DeleteOutlined />}
            loading={deleteMutation.isPending && deleteMutation.variables === row.id}
            onClick={(event) => event.stopPropagation()}
          />
        </Popconfirm>
      )
    });
  }

  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Departments" value={departments.length} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Combined Budget" value={formatCurrency(totalBudget)} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Department Members" value={totalMembers} />
          </Card>
        </Col>
      </Row>

      <Card
        className="section"
        title="Departments"
        extra={
          <Button type="primary" icon={<PlusOutlined />} disabled={!canCreate} onClick={openDrawer}>
            New Department
          </Button>
        }
      >
        {departmentsQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : departments.length === 0 ? (
          <Empty description="No departments yet" />
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={departments}
            loading={departmentsQuery.isFetching}
            pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
            scroll={{ x: 720 }}
            size={isMobile ? 'small' : 'middle'}
            rowClassName={(row) => (row.id === selectedId ? 'ant-table-row-selected' : '')}
            onRow={(row) => ({ onClick: () => setSelectedId(row.id), style: { cursor: 'pointer' } })}
          />
        )}
      </Card>

      {selected && (
        <Card
          className="section"
          title={selected.name}
          extra={
            <Space wrap>
              {selected.objectives.map((objective) => (
                <Tag key={objective} color="geekblue">
                  {objective}
                </Tag>
              ))}
            </Space>
          }
        >
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Space wrap>
              <Text type="secondary">Church Year</Text>
              <InputNumber
                min={2000}
                max={2100}
                value={churchYear}
                onChange={(value) => setChurchYear(value ?? DEFAULT_CHURCH_YEAR)}
              />
            </Space>
            <Tabs
              defaultActiveKey="members"
              items={[
                {
                  key: 'members',
                  label: 'Members',
                  children: <MembersTab departmentId={selected.id} canManage={canManage} isMobile={isMobile} />
                },
                {
                  key: 'activities',
                  label: 'Activities',
                  children: (
                    <ActivitiesTab
                      departmentId={selected.id}
                      churchYear={churchYear}
                      canManage={canManage}
                      isMobile={isMobile}
                      drawerWidth={drawerWidth}
                    />
                  )
                },
                {
                  key: 'budget',
                  label: 'Budget',
                  children: <BudgetTab departmentId={selected.id} churchYear={churchYear} isMobile={isMobile} />
                }
              ]}
            />
          </Space>
        </Card>
      )}

      <DepartmentFormDrawer
        form={form}
        open={drawerOpen}
        width={drawerWidth}
        orgUnitOptions={orgUnitOptions}
        orgUnitsLoading={orgUnitsQuery.isLoading}
        memberOptions={memberOptions}
        membersLoading={membersQuery.isLoading}
        loading={createMutation.isPending}
        onClose={() => setDrawerOpen(false)}
        onSubmit={onSubmit}
      />
    </>
  );
}
