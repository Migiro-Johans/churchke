'use client';

import React from 'react';
import { Form, Input, Modal, Typography } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { LoginInput } from '@/lib/api';

const { Text } = Typography;

type LoginModalProps = {
  form: FormInstance<LoginInput>;
  open: boolean;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (values: LoginInput) => void;
};

export function LoginModal({ form, open, loading, onCancel, onSubmit }: LoginModalProps) {
  return (
    <Modal
      title="Sign In"
      open={open}
      okText="Sign In"
      okButtonProps={{ loading }}
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Enter your email' }]}>
          <Input />
        </Form.Item>
        <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Enter your password' }]}>
          <Input.Password />
        </Form.Item>
        <Text type="secondary">Local seed password: ChurchKE123!</Text>
      </Form>
    </Modal>
  );
}
