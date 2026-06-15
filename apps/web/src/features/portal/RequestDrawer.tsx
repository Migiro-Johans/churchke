'use client';

import React from 'react';
import { Button, DatePicker, Drawer, Form, Input, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { Dayjs } from 'dayjs';
import type { PortalRequestType } from './api';

export type RequestFormValues = {
  type: PortalRequestType;
  subject: string;
  details?: string;
  preferredDate?: Dayjs;
};

type RequestDrawerProps = {
  form: FormInstance<RequestFormValues>;
  open: boolean;
  width: string | number;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: RequestFormValues) => void;
};

export function RequestDrawer({ form, open, width, loading, onClose, onSubmit }: RequestDrawerProps) {
  return (
    <Drawer title="Request a Visit / See a Pastor" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" initialValues={{ type: 'PASTORAL_VISIT' }} onFinish={onSubmit}>
        <Form.Item label="What do you need?" name="type" rules={[{ required: true, message: 'Choose a request type' }]}>
          <Select
            options={[
              { label: 'Home Visitation', value: 'VISITATION' },
              { label: 'Pastoral Visit', value: 'PASTORAL_VISIT' },
              { label: 'Prayer', value: 'PRAYER' },
              { label: 'Counseling', value: 'COUNSELING' },
              { label: 'Other', value: 'OTHER' }
            ]}
          />
        </Form.Item>
        <Form.Item label="Subject" name="subject" rules={[{ required: true, message: 'Enter a short subject' }]}>
          <Input placeholder="e.g. Prayer for my family" />
        </Form.Item>
        <Form.Item label="Details" name="details">
          <Input.TextArea rows={4} placeholder="Share anything that would help us serve you better" />
        </Form.Item>
        <Form.Item label="Preferred Date" name="preferredDate">
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Send Request
        </Button>
      </Form>
    </Drawer>
  );
}
