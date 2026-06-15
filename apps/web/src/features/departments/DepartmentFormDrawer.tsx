'use client';

import React from 'react';
import { Button, Drawer, Form, Input, InputNumber, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';

export type DepartmentFormValues = {
  name: string;
  orgUnitId: string;
  objectives?: string[];
  budget?: number;
  leaderId?: string;
};

type DepartmentFormDrawerProps = {
  form: FormInstance<DepartmentFormValues>;
  open: boolean;
  width: string | number;
  orgUnitOptions: Array<{ label: string; value: string }>;
  orgUnitsLoading: boolean;
  memberOptions: Array<{ label: string; value: string }>;
  membersLoading: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: DepartmentFormValues) => void;
};

export function DepartmentFormDrawer({
  form,
  open,
  width,
  orgUnitOptions,
  orgUnitsLoading,
  memberOptions,
  membersLoading,
  loading,
  onClose,
  onSubmit
}: DepartmentFormDrawerProps) {
  return (
    <Drawer title="New Department" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <Form.Item label="Org Unit" name="orgUnitId" rules={[{ required: true, message: 'Select an org unit' }]}>
          <Select options={orgUnitOptions} loading={orgUnitsLoading} placeholder="Select org unit" />
        </Form.Item>
        <Form.Item label="Department Name" name="name" rules={[{ required: true, message: 'Enter a department name' }]}>
          <Input placeholder="Worship & Music" />
        </Form.Item>
        <Form.Item label="Objectives" name="objectives" tooltip="Press enter to add each objective">
          <Select mode="tags" tokenSeparators={[',']} placeholder="Add objectives" open={false} suffixIcon={null} />
        </Form.Item>
        <Form.Item label="Annual Budget (KES)" name="budget">
          <InputNumber<number>
            min={0}
            style={{ width: '100%' }}
            placeholder="250000"
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(value) => Number((value ?? '').replace(/,/g, ''))}
          />
        </Form.Item>
        <Form.Item label="Leader" name="leaderId">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={memberOptions}
            loading={membersLoading}
            placeholder="Select a leader (optional)"
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Create Department
        </Button>
      </Form>
    </Drawer>
  );
}
