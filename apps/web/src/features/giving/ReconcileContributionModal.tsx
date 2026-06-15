'use client';

import React from 'react';
import { Card, Form, Input, Modal, Select, Space, Statistic, Typography } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { AccountLookup, ReconcileContributionInput } from '@/lib/api';
import type { ContributionRow } from '@/features/types';

const { Text } = Typography;

type ReconcileContributionModalProps = {
  form: FormInstance<ReconcileContributionInput>;
  open: boolean;
  loading: boolean;
  selectedContribution: ContributionRow | null;
  assetAccounts: AccountLookup[];
  revenueAccounts: AccountLookup[];
  accountsLoading: boolean;
  onCancel: () => void;
  onSubmit: (values: ReconcileContributionInput) => void;
};

function accountOptions(accounts: AccountLookup[]) {
  return accounts.map((account) => ({
    label: `${account.code} - ${account.name}`,
    value: account.id
  }));
}

export function ReconcileContributionModal({
  form,
  open,
  loading,
  selectedContribution,
  assetAccounts,
  revenueAccounts,
  accountsLoading,
  onCancel,
  onSubmit
}: ReconcileContributionModalProps) {
  return (
    <Modal
      title="Reconcile Contribution"
      open={open}
      okText="Post Receipt"
      okButtonProps={{ loading }}
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {selectedContribution && (
          <Card size="small">
            <Statistic title={selectedContribution.fund} prefix="KES" value={selectedContribution.amount} />
            <Text type="secondary">
              {selectedContribution.member ?? 'Anonymous'} / {selectedContribution.channel}
            </Text>
          </Card>
        )}
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item label="Deposit / Asset Account" name="assetAccountId" rules={[{ required: true, message: 'Select an asset account' }]}>
            <Select options={accountOptions(assetAccounts)} loading={accountsLoading} />
          </Form.Item>
          <Form.Item label="Revenue Account" name="revenueAccountId" rules={[{ required: true, message: 'Select a revenue account' }]}>
            <Select options={accountOptions(revenueAccounts)} loading={accountsLoading} />
          </Form.Item>
          <Form.Item label="Receipt Number" name="receiptNumber">
            <Input placeholder="Auto-generated if blank" />
          </Form.Item>
        </Form>
      </Space>
    </Modal>
  );
}
