'use client';

import React from 'react';
import { Button, Drawer, Form, Input, InputNumber, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { RecordContributionInput } from '@/lib/api';

type ContributionDrawerProps = {
  form: FormInstance<RecordContributionInput>;
  open: boolean;
  width: string | number;
  fundOptions: Array<{ label: string; value: string }>;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: RecordContributionInput) => void;
};

export function ContributionDrawer({
  form,
  open,
  width,
  fundOptions,
  loading,
  onClose,
  onSubmit
}: ContributionDrawerProps) {
  return (
    <Drawer title="Record Contribution" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" initialValues={{ channel: 'MPESA', fundCode: 'TITHE' }} onFinish={onSubmit}>
        <Form.Item label="Member Number" name="memberNumber">
          <Input placeholder="MBR-000245" />
        </Form.Item>
        <Form.Item label="Fund" name="fundCode" rules={[{ required: true, message: 'Select a fund' }]}>
          <Select options={fundOptions} />
        </Form.Item>
        <Form.Item label="Channel" name="channel" rules={[{ required: true, message: 'Select a channel' }]}>
          <Select
            options={[
              { label: 'M-Pesa', value: 'MPESA' },
              { label: 'Cash', value: 'CASH' },
              { label: 'Bank', value: 'BANK' },
              { label: 'Card', value: 'CARD' },
              { label: 'Online', value: 'ONLINE' }
            ]}
          />
        </Form.Item>
        <Form.Item label="External Reference" name="externalRef">
          <Input placeholder="M-Pesa receipt, bank slip, or batch ID" />
        </Form.Item>
        <Form.Item label="Amount" name="amount" rules={[{ required: true, message: 'Enter an amount' }]}>
          <InputNumber prefix="KES" min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Record Gift
        </Button>
      </Form>
    </Drawer>
  );
}
