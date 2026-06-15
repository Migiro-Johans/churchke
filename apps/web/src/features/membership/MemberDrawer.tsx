'use client';

import React from 'react';
import { Button, Drawer, Form, Input, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { CreateMemberInput } from '@/lib/api';

type MemberDrawerProps = {
  form: FormInstance<CreateMemberInput>;
  open: boolean;
  width: string | number;
  orgUnitOptions: Array<{ label: string; value: string }>;
  orgUnitsLoading: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: CreateMemberInput) => void;
};

export function MemberDrawer({
  form,
  open,
  width,
  orgUnitOptions,
  orgUnitsLoading,
  loading,
  onClose,
  onSubmit
}: MemberDrawerProps) {
  return (
    <Drawer title="Add Member" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" initialValues={{ gender: 'UNDISCLOSED', status: 'ACTIVE' }} onFinish={onSubmit}>
        <Form.Item label="Church / Org Unit" name="orgUnitId" rules={[{ required: true, message: 'Select an org unit' }]}>
          <Select options={orgUnitOptions} loading={orgUnitsLoading} />
        </Form.Item>
        <Form.Item label="Member Number" name="memberNumber" rules={[{ required: true, message: 'Enter a member number' }]}>
          <Input placeholder="MBR-000247" />
        </Form.Item>
        <Form.Item label="Full Name" name="fullName" rules={[{ required: true, message: 'Enter full name' }]}>
          <Input placeholder="Jane Wanjiku" />
        </Form.Item>
        <Form.Item label="Gender" name="gender">
          <Select
            options={[
              { label: 'Female', value: 'FEMALE' },
              { label: 'Male', value: 'MALE' },
              { label: 'Other', value: 'OTHER' },
              { label: 'Undisclosed', value: 'UNDISCLOSED' }
            ]}
          />
        </Form.Item>
        <Form.Item label="Status" name="status">
          <Select
            options={[
              { label: 'Active', value: 'ACTIVE' },
              { label: 'Visitor', value: 'VISITOR' },
              { label: 'New Convert', value: 'NEW_CONVERT' },
              { label: 'Inactive', value: 'INACTIVE' }
            ]}
          />
        </Form.Item>
        <Form.Item label="Phone" name="phone">
          <Input placeholder="+254700000247" />
        </Form.Item>
        <Form.Item label="Email" name="email">
          <Input placeholder="member@example.com" />
        </Form.Item>
        <Form.Item label="Occupation" name="occupation">
          <Input placeholder="Teacher" />
        </Form.Item>
        <Form.Item label="Address" name="address">
          <Input placeholder="Nairobi" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Create Member
        </Button>
      </Form>
    </Drawer>
  );
}
