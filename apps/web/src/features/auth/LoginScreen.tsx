'use client';

import React from 'react';
import { BankOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { Button, Divider, Form, Input, Typography } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { LoginInput } from '@/lib/api';

const { Title, Text } = Typography;

type LoginScreenProps = {
  form: FormInstance<LoginInput>;
  loading: boolean;
  demoLoading: boolean;
  onSubmit: (values: LoginInput) => void;
  onDemoLogin: () => void;
};

const ROLE_HIGHLIGHTS = [
  'Treasurers reconcile giving and post to the ledger',
  'Church admins manage members, departments and events',
  'Members track their own giving from the portal'
];

export function LoginScreen({ form, loading, demoLoading, onSubmit, onDemoLogin }: LoginScreenProps) {
  return (
    <div className="login-screen">
      <aside className="login-aside">
        <div className="login-aside-brand">
          <BankOutlined />
          <span>ChurchKE ERP</span>
        </div>
        <div className="login-aside-copy">
          <Title level={2} className="login-aside-title">
            One workspace for your whole church.
          </Title>
          <Text className="login-aside-sub">
            Giving, membership, accounting, communications and events — secured behind your role.
          </Text>
          <ul className="login-aside-list">
            {ROLE_HIGHLIGHTS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <Text className="login-aside-foot">Adventist church management, built for Kenya.</Text>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <div className="login-card-brand">
            <BankOutlined />
            <span>ChurchKE ERP</span>
          </div>
          <Title level={3} className="login-card-title">Welcome back</Title>
          <Text type="secondary">Sign in to access your church workspace.</Text>

          <Form form={form} layout="vertical" onFinish={onSubmit} className="login-form" requiredMark={false}>
            <Form.Item
              label="Email"
              name="email"
              rules={[
                { required: true, message: 'Enter your email' },
                { type: 'email', message: 'Enter a valid email address' }
              ]}
            >
              <Input size="large" prefix={<MailOutlined />} placeholder="you@church.org" autoComplete="email" />
            </Form.Item>
            <Form.Item
              label="Password"
              name="password"
              rules={[
                { required: true, message: 'Enter your password' },
                { min: 8, message: 'Password must be at least 8 characters' }
              ]}
            >
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="••••••••" autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={loading}>
              Sign In
            </Button>
          </Form>

          <Divider plain>or</Divider>
          <Button size="large" block onClick={onDemoLogin} loading={demoLoading}>
            Explore with demo data
          </Button>
          <Text type="secondary" className="login-hint">
            Seed login: treasurer@churchke.test / ChurchKE123!
          </Text>
        </div>
      </main>
    </div>
  );
}
