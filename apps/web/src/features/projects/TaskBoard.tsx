'use client';

import React from 'react';
import { Button, Card, Col, Empty, Popconfirm, Row, Select, Space, Tag, Typography } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { formatDate } from '@/lib/format';
import type { ProjectTask, TaskStatus } from './api';

const { Text } = Typography;

export const TASK_STATUS_COLUMNS: Array<{ key: TaskStatus; title: string; color: string }> = [
  { key: 'TODO', title: 'To Do', color: 'default' },
  { key: 'IN_PROGRESS', title: 'In Progress', color: 'blue' },
  { key: 'BLOCKED', title: 'Blocked', color: 'red' },
  { key: 'DONE', title: 'Done', color: 'green' }
];

export const TASK_STATUS_OPTIONS: Array<{ label: string; value: TaskStatus }> = TASK_STATUS_COLUMNS.map(
  (column) => ({ label: column.title, value: column.key })
);

type TaskBoardProps = {
  tasks: ProjectTask[];
  canManage: boolean;
  mutatingTaskId?: string | null;
  onChangeStatus: (task: ProjectTask, status: TaskStatus) => void;
  onDelete: (task: ProjectTask) => void;
};

export function TaskBoard({ tasks, canManage, mutatingTaskId, onChangeStatus, onDelete }: TaskBoardProps) {
  return (
    <Row gutter={[12, 12]}>
      {TASK_STATUS_COLUMNS.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.key);
        return (
          <Col xs={24} sm={12} lg={6} key={column.key}>
            <Card
              size="small"
              title={
                <Space>
                  <Tag color={column.color}>{column.title}</Tag>
                  <Text type="secondary">{columnTasks.length}</Text>
                </Space>
              }
              styles={{ body: { minHeight: 120 } }}
            >
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                {columnTasks.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tasks" />}
                {columnTasks.map((task) => (
                  <Card key={task.id} size="small" type="inner" styles={{ body: { padding: 12 } }}>
                    <Space direction="vertical" size={6} style={{ width: '100%' }}>
                      <Text strong>{task.title}</Text>
                      {task.description && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {task.description}
                        </Text>
                      )}
                      {task.assignee && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {task.assignee.fullName}
                        </Text>
                      )}
                      {task.dueDate && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Due {formatDate(task.dueDate)}
                        </Text>
                      )}
                      {canManage && (
                        <Space size={4} style={{ width: '100%', justifyContent: 'space-between' }}>
                          <Select
                            size="small"
                            value={task.status}
                            options={TASK_STATUS_OPTIONS}
                            style={{ width: 130 }}
                            loading={mutatingTaskId === task.id}
                            onChange={(value) => onChangeStatus(task, value)}
                          />
                          <Popconfirm title="Delete this task?" onConfirm={() => onDelete(task)}>
                            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      )}
                    </Space>
                  </Card>
                ))}
              </Space>
            </Card>
          </Col>
        );
      })}
    </Row>
  );
}
