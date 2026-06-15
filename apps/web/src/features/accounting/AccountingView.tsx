'use client';

import React from 'react';
import { Button, Card, Col, Row, Statistic, Table } from 'antd';
import type { TableProps } from 'antd';
import type { AccountLookup, JournalEntryRecord } from '@/lib/api';

type AccountingViewProps = {
  accounts: AccountLookup[];
  journals: JournalEntryRecord[];
  accountsByType: Record<string, number>;
  accountColumns: TableProps<AccountLookup>['columns'];
  journalColumns: TableProps<JournalEntryRecord>['columns'];
  isMobile: boolean;
  hasToken: boolean;
  canPostAccounting: boolean;
  accountsLoading: boolean;
  journalsLoading: boolean;
  connectDemoData: () => void;
  openJournalDrawer: () => void;
};

export function AccountingView({
  accounts,
  journals,
  accountsByType,
  accountColumns,
  journalColumns,
  isMobile,
  hasToken,
  canPostAccounting,
  accountsLoading,
  journalsLoading,
  connectDemoData,
  openJournalDrawer
}: AccountingViewProps) {
  return (
    <>
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Accounts" value={accounts.length} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card className="metric-card">
            <Statistic title="Asset Accounts" value={accountsByType.ASSET ?? 0} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card className="metric-card">
            <Statistic title="Journal Entries" value={journals.length} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="section">
        <Col xs={24} xl={10}>
          <Card title="Chart of Accounts" extra={!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}>
            <Table
              rowKey="id"
              columns={accountColumns}
              dataSource={accounts}
              loading={accountsLoading}
              pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
              scroll={{ x: 420 }}
              size={isMobile ? 'small' : 'middle'}
            />
          </Card>
        </Col>
        <Col xs={24} xl={14}>
          <Card title="Journal Entries" extra={<Button type="primary" disabled={!canPostAccounting} onClick={openJournalDrawer}>Post Journal</Button>}>
            <Table
              rowKey="id"
              columns={journalColumns}
              dataSource={journals}
              loading={journalsLoading}
              pagination={{ pageSize: 6, size: isMobile ? 'small' : 'default' }}
              scroll={{ x: 760 }}
              size={isMobile ? 'small' : 'middle'}
            />
          </Card>
        </Col>
      </Row>
    </>
  );
}
