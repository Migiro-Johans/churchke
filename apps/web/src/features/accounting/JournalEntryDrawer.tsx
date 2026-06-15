'use client';

import React from 'react';
import { Button, Drawer, Form, Input, InputNumber, Select } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { AccountLookup } from '@/lib/api';
import type { ManualJournalForm } from '@/features/types';

type JournalEntryDrawerProps = {
  form: FormInstance<ManualJournalForm>;
  open: boolean;
  width: string | number;
  accounts: AccountLookup[];
  accountsLoading: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: ManualJournalForm) => void;
};

function accountOptions(accounts: AccountLookup[]) {
  return accounts.map((account) => ({
    label: `${account.code} - ${account.name}`,
    value: account.id
  }));
}

export function JournalEntryDrawer({
  form,
  open,
  width,
  accounts,
  accountsLoading,
  loading,
  onClose,
  onSubmit
}: JournalEntryDrawerProps) {
  return (
    <Drawer title="Post Journal Entry" width={width} open={open} onClose={onClose}>
      <Form form={form} layout="vertical" initialValues={{ source: 'MANUAL' }} onFinish={onSubmit}>
        <Form.Item label="Description" name="description" rules={[{ required: true, message: 'Enter a description' }]}>
          <Input placeholder="Manual adjustment" />
        </Form.Item>
        <Form.Item label="Source" name="source">
          <Input placeholder="MANUAL" />
        </Form.Item>
        <Form.Item label="Debit Account" name="debitAccountId" rules={[{ required: true, message: 'Select debit account' }]}>
          <Select options={accountOptions(accounts)} loading={accountsLoading} />
        </Form.Item>
        <Form.Item label="Credit Account" name="creditAccountId" rules={[{ required: true, message: 'Select credit account' }]}>
          <Select options={accountOptions(accounts)} loading={accountsLoading} />
        </Form.Item>
        <Form.Item label="Amount" name="amount" rules={[{ required: true, message: 'Enter an amount' }]}>
          <InputNumber prefix="KES" min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item label="Memo" name="memo">
          <Input placeholder="Optional line memo" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading} block>
          Post Balanced Entry
        </Button>
      </Form>
    </Drawer>
  );
}
