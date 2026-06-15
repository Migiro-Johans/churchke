'use client';

import React from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Divider,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Progress,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Typography,
  message
} from 'antd';
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadMembers, loadOrgUnits } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import { useAppStore } from '@/lib/store';
import { hasAnyRole } from '@/lib/permissions';
import {
  createProject,
  createTask,
  deleteTask,
  loadProject,
  loadProjects,
  updateMilestone,
  updateProject,
  updateTask
} from './api';
import type {
  CreateProjectInput,
  ProjectStatus,
  ProjectSummary,
  ProjectTask,
  TaskStatus
} from './api';
import { ProjectFormDrawer } from './ProjectFormDrawer';
import type { ProjectFormValues } from './ProjectFormDrawer';
import { TASK_STATUS_OPTIONS, TaskBoard } from './TaskBoard';

const { Title, Text } = Typography;

const PROJECT_WRITE_ROLES = ['church_admin', 'treasurer', 'department_leader'] as const;

const PROJECT_STATUS_OPTIONS: Array<{ label: string; value: ProjectStatus }> = [
  { label: 'Planned', value: 'PLANNED' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Complete', value: 'COMPLETE' },
  { label: 'Cancelled', value: 'CANCELLED' }
];

function projectStatusColor(status: ProjectStatus | string): string {
  if (status === 'ACTIVE') return 'blue';
  if (status === 'COMPLETE') return 'green';
  if (status === 'PAUSED') return 'gold';
  if (status === 'CANCELLED') return 'red';
  return 'default';
}

export default function ProjectsView() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const queryClient = useQueryClient();

  const currentUser = useAppStore((state) => state.currentUser);
  const roles = currentUser?.roles ?? [];
  const canManage = hasAnyRole(roles, PROJECT_WRITE_ROLES);

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [taskTitle, setTaskTitle] = React.useState('');
  const [taskAssignee, setTaskAssignee] = React.useState<string | undefined>(undefined);
  const [taskStatus, setTaskStatus] = React.useState<TaskStatus>('TODO');
  const [form] = Form.useForm<ProjectFormValues>();

  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: loadProjects });

  const detailQuery = useQuery({
    queryKey: ['projects', selectedId],
    queryFn: () => loadProject(selectedId as string),
    enabled: Boolean(selectedId)
  });

  const orgUnitsQuery = useQuery({
    queryKey: ['projects', 'org-units'],
    queryFn: loadOrgUnits,
    enabled: drawerOpen
  });

  const membersQuery = useQuery({
    queryKey: ['projects', 'members'],
    queryFn: () => loadMembers(),
    enabled: Boolean(selectedId) && canManage
  });

  const invalidateProjects = () => queryClient.invalidateQueries({ queryKey: ['projects'] });

  const createProjectMutation = useMutation({
    mutationFn: (input: CreateProjectInput) => createProject(input),
    onSuccess: () => {
      message.success('Project created');
      setDrawerOpen(false);
      form.resetFields();
      invalidateProjects();
    },
    onError: () => message.error('Could not create project')
  });

  const updateProjectMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof updateProject>[1] }) =>
      updateProject(id, input),
    onSuccess: () => {
      message.success('Project updated');
      invalidateProjects();
    },
    onError: () => message.error('Could not update project')
  });

  const createTaskMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Parameters<typeof createTask>[1] }) =>
      createTask(id, input),
    onSuccess: () => {
      message.success('Task added');
      setTaskTitle('');
      setTaskAssignee(undefined);
      setTaskStatus('TODO');
      invalidateProjects();
    },
    onError: () => message.error('Could not add task')
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: Parameters<typeof updateTask>[1] }) =>
      updateTask(taskId, input),
    onSuccess: () => invalidateProjects(),
    onError: () => message.error('Could not update task')
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      message.success('Task deleted');
      invalidateProjects();
    },
    onError: () => message.error('Could not delete task')
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: ({ mid, input }: { mid: string; input: Parameters<typeof updateMilestone>[1] }) =>
      updateMilestone(mid, input),
    onSuccess: () => invalidateProjects(),
    onError: () => message.error('Could not update milestone')
  });

  const handleCreateProject = (values: ProjectFormValues) => {
    const [start, end] = values.dates ?? [];
    createProjectMutation.mutate({
      name: values.name,
      category: values.category,
      budget: values.budget,
      orgUnitId: values.orgUnitId,
      status: values.status,
      startDate: start ? start.toISOString() : undefined,
      endDate: end ? end.toISOString() : undefined
    });
  };

  const handleAddTask = () => {
    if (!selectedId || !taskTitle.trim()) {
      message.warning('Enter a task title');
      return;
    }
    createTaskMutation.mutate({
      id: selectedId,
      input: { title: taskTitle.trim(), assigneeMemberId: taskAssignee, status: taskStatus }
    });
  };

  const handleTaskStatusChange = (task: ProjectTask, status: TaskStatus) => {
    updateTaskMutation.mutate({ taskId: task.id, input: { status } });
  };

  const detail = detailQuery.data;

  const orgUnitOptions = (orgUnitsQuery.data ?? []).map((unit) => ({ label: unit.name, value: unit.id }));
  const memberOptions = (membersQuery.data ?? []).map((member) => ({
    label: `${member.fullName} (${member.memberNumber})`,
    value: member.id
  }));

  if (projectsQuery.isLoading) {
    return (
      <Card className="section">
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    );
  }

  if (projectsQuery.isError) {
    return <Alert type="error" showIcon message="Could not load projects" description="Please try again later." />;
  }

  const projects = projectsQuery.data ?? [];

  return (
    <>
      <Card
        className="section"
        title="Projects"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            disabled={!canManage}
            onClick={() => setDrawerOpen(true)}
          >
            New Project
          </Button>
        }
      >
        {projects.length === 0 ? (
          <Empty description="No projects yet" />
        ) : (
          <Row gutter={[12, 12]}>
            {projects.map((project) => (
              <Col xs={24} md={12} xl={8} key={project.id}>
                <ProjectCard
                  project={project}
                  active={project.id === selectedId}
                  onSelect={() => setSelectedId(project.id)}
                />
              </Col>
            ))}
          </Row>
        )}
      </Card>

      {selectedId && (
        <Card
          className="section"
          title={
            <Space>
              {isMobile && (
                <Button size="small" icon={<ArrowLeftOutlined />} onClick={() => setSelectedId(null)} />
              )}
              <span>{detail?.name ?? 'Project Detail'}</span>
            </Space>
          }
          extra={!isMobile && <Button onClick={() => setSelectedId(null)}>Close</Button>}
        >
          {detailQuery.isLoading || !detail ? (
            <Skeleton active paragraph={{ rows: 5 }} />
          ) : (
            <Space direction="vertical" size={20} style={{ width: '100%' }}>
              <Row gutter={[12, 12]}>
                <Col xs={12} md={6}>
                  <Statistic title="Budget" value={formatCurrency(detail.budget)} valueStyle={{ fontSize: 18 }} />
                </Col>
                <Col xs={12} md={6}>
                  <Statistic title="Raised" value={formatCurrency(detail.raised)} valueStyle={{ fontSize: 18 }} />
                </Col>
                <Col xs={12} md={6}>
                  <Statistic title="Spent" value={formatCurrency(detail.spent)} valueStyle={{ fontSize: 18 }} />
                </Col>
                <Col xs={12} md={6}>
                  <Statistic title="Org Unit" value={detail.orgUnit.name} valueStyle={{ fontSize: 18 }} />
                </Col>
              </Row>

              <Card size="small" title="Status & Progress">
                <Row gutter={[16, 16]} align="middle">
                  <Col xs={24} md={8}>
                    <Text type="secondary">Status</Text>
                    <Select
                      style={{ width: '100%', marginTop: 4 }}
                      value={detail.status}
                      options={PROJECT_STATUS_OPTIONS}
                      disabled={!canManage}
                      loading={updateProjectMutation.isPending}
                      onChange={(value) =>
                        updateProjectMutation.mutate({ id: detail.id, input: { status: value } })
                      }
                    />
                  </Col>
                  <Col xs={24} md={16}>
                    <Text type="secondary">Progress ({detail.progressPct}%)</Text>
                    <div style={{ marginTop: 4 }}>
                      <Progress percent={detail.progressPct} />
                    </div>
                    {canManage && (
                      <Space style={{ marginTop: 8 }}>
                        <InputNumber
                          min={0}
                          max={100}
                          defaultValue={detail.progressPct}
                          key={`${detail.id}-${detail.progressPct}`}
                          formatter={(value) => `${value}%`}
                          parser={(value) => Number((value ?? '').replace('%', ''))}
                          onPressEnter={(event) => {
                            const next = Number((event.target as HTMLInputElement).value.replace('%', ''));
                            if (Number.isFinite(next)) {
                              updateProjectMutation.mutate({
                                id: detail.id,
                                input: { progressPct: Math.min(100, Math.max(0, next)) }
                              });
                            }
                          }}
                        />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Press Enter to save
                        </Text>
                      </Space>
                    )}
                  </Col>
                </Row>
              </Card>

              <div>
                <Title level={5}>Task Board</Title>
                {canManage && (
                  <Space.Compact style={{ width: '100%', marginBottom: 12 }} block>
                    <Input
                      placeholder="New task title"
                      value={taskTitle}
                      onChange={(event) => setTaskTitle(event.target.value)}
                      onPressEnter={handleAddTask}
                    />
                    <Select
                      placeholder="Assignee"
                      style={{ minWidth: 160 }}
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      value={taskAssignee}
                      options={memberOptions}
                      loading={membersQuery.isLoading}
                      onChange={(value) => setTaskAssignee(value)}
                    />
                    <Select
                      style={{ minWidth: 130 }}
                      value={taskStatus}
                      options={TASK_STATUS_OPTIONS}
                      onChange={(value) => setTaskStatus(value)}
                    />
                    <Button type="primary" loading={createTaskMutation.isPending} onClick={handleAddTask}>
                      Add
                    </Button>
                  </Space.Compact>
                )}
                <TaskBoard
                  tasks={detail.tasks}
                  canManage={canManage}
                  mutatingTaskId={
                    updateTaskMutation.isPending ? updateTaskMutation.variables?.taskId : null
                  }
                  onChangeStatus={handleTaskStatusChange}
                  onDelete={(task) => deleteTaskMutation.mutate(task.id)}
                />
              </div>

              <Divider style={{ margin: 0 }} />

              <div>
                <Title level={5}>Milestones</Title>
                {detail.milestones.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No milestones" />
                ) : (
                  <Space direction="vertical" size={8} style={{ width: '100%' }}>
                    {detail.milestones.map((milestone) => (
                      <Card key={milestone.id} size="small" styles={{ body: { padding: '8px 12px' } }}>
                        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                          <Checkbox
                            checked={milestone.completed}
                            disabled={!canManage || updateMilestoneMutation.isPending}
                            onChange={(event) =>
                              updateMilestoneMutation.mutate({
                                mid: milestone.id,
                                input: { completed: event.target.checked }
                              })
                            }
                          >
                            <Text delete={milestone.completed}>{milestone.name}</Text>
                          </Checkbox>
                          {milestone.dueDate && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              Due {formatDate(milestone.dueDate)}
                            </Text>
                          )}
                        </Space>
                      </Card>
                    ))}
                  </Space>
                )}
              </div>
            </Space>
          )}
        </Card>
      )}

      <ProjectFormDrawer
        form={form}
        open={drawerOpen}
        width={isMobile ? '100%' : 420}
        orgUnitOptions={orgUnitOptions}
        orgUnitsLoading={orgUnitsQuery.isLoading}
        loading={createProjectMutation.isPending}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleCreateProject}
      />
    </>
  );
}

type ProjectCardProps = {
  project: ProjectSummary;
  active: boolean;
  onSelect: () => void;
};

function ProjectCard({ project, active, onSelect }: ProjectCardProps) {
  return (
    <Card
      hoverable
      onClick={onSelect}
      style={active ? { borderColor: '#1677ff' } : undefined}
      styles={{ body: { padding: 16 } }}
    >
      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }} align="start">
          <Text strong>{project.name}</Text>
          <Tag color={projectStatusColor(project.status)}>{project.status}</Tag>
        </Space>
        <Space size={6} wrap>
          <Tag>{project.category}</Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {project.orgUnitName}
          </Text>
        </Space>
        <Progress percent={project.progressPct} size="small" />
        <Row gutter={8}>
          <Col span={8}>
            <Statistic title="Budget" value={formatCurrency(project.budget)} valueStyle={{ fontSize: 13 }} />
          </Col>
          <Col span={8}>
            <Statistic title="Raised" value={formatCurrency(project.raised)} valueStyle={{ fontSize: 13 }} />
          </Col>
          <Col span={8}>
            <Statistic title="Spent" value={formatCurrency(project.spent)} valueStyle={{ fontSize: 13 }} />
          </Col>
        </Row>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {project.taskCount} tasks · {project.milestoneCount} milestones
        </Text>
      </Space>
    </Card>
  );
}
