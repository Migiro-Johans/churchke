'use client';

import React from 'react';
import { Button, DatePicker, Drawer, Form, Input, InputNumber, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { Dayjs } from 'dayjs';
import type { ProjectStatus } from './api';

export type ProjectFormValues = {
  name: string;
  category: string;
  budget: number;
  orgUnitId: string;
  status?: ProjectStatus;
  dates?: [Dayjs | null, Dayjs | null] | null;
};

type ProjectFormDrawerProps = {
  form: FormInstance<ProjectFormValues>;
  open: boolean;
  width: string | number;
  orgUnitOptions: Array<{ label: string; value: string }>;
  orgUnitsLoading: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => void;
};

const STATUS_OPTIONS = [
  { label: 'Planned', value: 'PLANNED' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Complete', value: 'COMPLETE' },
  { label: 'Cancelled', value: 'CANCELLED' }
];

export function ProjectFormDrawer({
  form,
  open,
  width,
  orgUnitOptions,
  orgUnitsLoading,
  loading,
  onClose,
  onSubmit
}: ProjectFormDrawerProps) {
  return (
    <Drawer title="New Project" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" initialValues={{ status: 'PLANNED' }} onFinish={onSubmit}>
        <Form.Item label="Org Unit" name="orgUnitId" rules={[{ required: true, message: 'Select an org unit' }]}>
          <Select options={orgUnitOptions} loading={orgUnitsLoading} placeholder="Select org unit" />
        </Form.Item>
        <Form.Item label="Project Name" name="name" rules={[{ required: true, message: 'Enter a project name' }]}>
          <Input placeholder="Sanctuary Renovation" />
        </Form.Item>
        <Form.Item label="Category" name="category" rules={[{ required: true, message: 'Enter a category' }]}>
          <Input placeholder="Construction" />
        </Form.Item>
        <Form.Item label="Budget (KES)" name="budget" rules={[{ required: true, message: 'Enter a budget' }]}>
          <InputNumber<number>
            min={0}
            style={{ width: '100%' }}
            placeholder="2500000"
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(value) => Number((value ?? '').replace(/,/g, ''))}
          />
        </Form.Item>
        <Form.Item label="Status" name="status">
          <Select options={STATUS_OPTIONS} />
        </Form.Item>
        <Form.Item label="Start / End Dates" name="dates">
          <DatePicker.RangePicker style={{ width: '100%' }} allowEmpty={[true, true]} />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Create Project
        </Button>
      </Form>
    </Drawer>
  );
}
