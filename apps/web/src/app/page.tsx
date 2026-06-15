'use client';

import React from 'react';
import {
  AuditOutlined,
  BankOutlined,
  CalendarOutlined,
  DashboardOutlined,
  DollarOutlined,
  FundProjectionScreenOutlined,
  MailOutlined,
  ProjectOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined
} from '@ant-design/icons';
import {
  Avatar,
  Badge,
  Button,
  ConfigProvider,
  Form,
  Grid,
  Layout,
  Menu,
  Card,
  Modal,
  Segmented,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
  theme
} from 'antd';
import type { MenuProps } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  demoLogin,
  loadAccounts,
  loadCurrentUser,
  loadDashboard,
  loadFunds,
  loadJournalEntries,
  login,
  logout,
  reconcileContribution,
  postJournalEntry,
  recordContribution,
  createMember,
  type DashboardData,
  type LoginInput,
  loadMembers,
  loadOrgUnits,
  type CreateMemberInput,
  type PostJournalEntryInput,
  type ReconcileContributionInput,
  type RecordContributionInput
} from '@/lib/api';
import { hasAnyRole, Permissions } from '@/lib/permissions';
import { useAppStore } from '@/lib/store';
import { LoginModal } from '@/features/auth/LoginModal';
import { AccountingView } from '@/features/accounting/AccountingView';
import { JournalEntryDrawer } from '@/features/accounting/JournalEntryDrawer';
import { buildAccountColumns, buildJournalColumns } from '@/features/accounting/columns';
import { DashboardView } from '@/features/dashboard/DashboardView';
import { ContributionDrawer } from '@/features/giving/ContributionDrawer';
import { ReconcileContributionModal } from '@/features/giving/ReconcileContributionModal';
import { buildContributionColumns } from '@/features/giving/columns';
import { MemberDrawer } from '@/features/membership/MemberDrawer';
import { MembershipView } from '@/features/membership/MembershipView';
import { buildMemberColumns } from '@/features/membership/columns';
import PortalView from '@/features/portal/PortalView';
import ProjectsView from '@/features/projects/ProjectsView';
import CommunicationsView from '@/features/communications/CommunicationsView';
import AttendanceView from '@/features/attendance/AttendanceView';
import DepartmentsView from '@/features/departments/DepartmentsView';
import EventsView from '@/features/events/EventsView';
import AdminView from '@/features/admin/AdminView';
import type { ContributionRow, ManualJournalForm } from '@/features/types';
import type { ActiveSection } from '@/lib/store';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const fallbackContributionRows: ContributionRow[] = [
  { key: '1', fund: 'Tithe', amount: 1850000, channel: 'M-Pesa', status: 'Reconciled' },
  { key: '2', fund: 'Combined Offering', amount: 420000, channel: 'Cash', status: 'Deposited' },
  { key: '3', fund: 'Building Fund', amount: 760000, channel: 'Bank', status: 'Pending Approval' },
  { key: '4', fund: 'Evangelism Fund', amount: 315000, channel: 'Card', status: 'Reconciled' }
];

const funds = [
  { type: 'Tithe', value: 45 },
  { type: 'Offering', value: 20 },
  { type: 'Projects', value: 25 },
  { type: 'Mission', value: 10 }
];

const fallbackDashboard: DashboardData = {
  members: 8426,
  contributions: 5400000,
  projects: 3,
  attendance: 6572,
  attendanceRate: 78,
  projectPledges: 18400000,
  pendingContributions: 0,
  givingTrend: [],
  givingByFund: funds,
  givingByChannel: [],
  projectsSummary: [],
  recentActivity: [],
  recentContributions: []
};

export default function HomePage() {
  const { themeMode, setThemeMode, activeTenantName, activeSection, setActiveSection, currentUser, setCurrentUser } = useAppStore();
  const [form] = Form.useForm<RecordContributionInput>();
  const [reconcileForm] = Form.useForm<ReconcileContributionInput>();
  const [memberForm] = Form.useForm<CreateMemberInput>();
  const [journalForm] = Form.useForm<ManualJournalForm>();
  const [loginForm] = Form.useForm<LoginInput>();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [memberDrawerOpen, setMemberDrawerOpen] = React.useState(false);
  const [journalDrawerOpen, setJournalDrawerOpen] = React.useState(false);
  const [loginModalOpen, setLoginModalOpen] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [reconcileModalOpen, setReconcileModalOpen] = React.useState(false);
  const [selectedContribution, setSelectedContribution] = React.useState<ContributionRow | null>(null);
  const [memberSearch, setMemberSearch] = React.useState('');
  const [hasToken, setHasToken] = React.useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const isDark = themeMode === 'dark';
  const chartHeight = isMobile ? 220 : 280;
  const attendanceChartHeight = isMobile ? 200 : 240;
  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: loadDashboard,
    enabled: hasToken,
    retry: false
  });
  const fundsQuery = useQuery({
    queryKey: ['funds'],
    queryFn: loadFunds,
    enabled: hasToken,
    retry: false
  });
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: loadAccounts,
    enabled: hasToken,
    retry: false
  });
  const orgUnitsQuery = useQuery({
    queryKey: ['orgUnits'],
    queryFn: loadOrgUnits,
    enabled: hasToken,
    retry: false
  });
  const membersQuery = useQuery({
    queryKey: ['members', memberSearch],
    queryFn: () => loadMembers(memberSearch),
    enabled: hasToken,
    retry: false
  });
  const journalEntriesQuery = useQuery({
    queryKey: ['journalEntries'],
    queryFn: loadJournalEntries,
    enabled: hasToken,
    retry: false
  });
  const recordContributionMutation = useMutation({
    mutationFn: async (input: RecordContributionInput) => {
      return recordContribution(input);
    },
    onSuccess: async () => {
      message.success('Contribution recorded');
      form.resetFields();
      setDrawerOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['funds'] })
      ]);
    },
    onError: () => {
      message.error('Could not record contribution');
    }
  });
  const reconcileContributionMutation = useMutation({
    mutationFn: (input: ReconcileContributionInput) => {
      if (!selectedContribution) throw new Error('No contribution selected');
      return reconcileContribution(selectedContribution.key, input);
    },
    onSuccess: async () => {
      message.success('Contribution receipted and journal posted');
      reconcileForm.resetFields();
      setSelectedContribution(null);
      setReconcileModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: () => {
      message.error('Could not reconcile contribution');
    }
  });
  const createMemberMutation = useMutation({
    mutationFn: async (input: CreateMemberInput) => {
      return createMember(input);
    },
    onSuccess: async () => {
      message.success('Member created');
      memberForm.resetFields();
      setMemberDrawerOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      ]);
    },
    onError: () => {
      message.error('Could not create member');
    }
  });
  const postJournalEntryMutation = useMutation({
    mutationFn: async (input: ManualJournalForm) => {
      const payload: PostJournalEntryInput = {
        description: input.description,
        source: input.source || 'MANUAL',
        lines: [
          {
            accountId: input.debitAccountId,
            debit: input.amount,
            credit: 0,
            memo: input.memo
          },
          {
            accountId: input.creditAccountId,
            debit: 0,
            credit: input.amount,
            memo: input.memo
          }
        ]
      };
      return postJournalEntry(payload);
    },
    onSuccess: async () => {
      message.success('Journal entry posted');
      journalForm.resetFields();
      setJournalDrawerOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['journalEntries'] });
    },
    onError: () => {
      message.error('Could not post journal entry');
    }
  });
  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: async () => {
      message.success('Signed in');
      const user = await loadCurrentUser();
      setCurrentUser(user);
      setHasToken(true);
      setLoginModalOpen(false);
      loginForm.resetFields();
      await Promise.all([
        dashboardQuery.refetch(),
        fundsQuery.refetch(),
        accountsQuery.refetch(),
        orgUnitsQuery.refetch(),
        membersQuery.refetch(),
        journalEntriesQuery.refetch()
      ]);
    },
    onError: () => {
      message.error('Invalid email or password');
    }
  });
  const dashboard = dashboardQuery.data ?? fallbackDashboard;
  const roles = currentUser?.roles ?? [];
  const canManageGiving = hasAnyRole(roles, Permissions.MANAGE_GIVING);
  const canManageMembers = hasAnyRole(roles, Permissions.MANAGE_MEMBERS);
  const canPostAccounting = hasAnyRole(roles, Permissions.POST_ACCOUNTING);
  const canViewAdmin = hasAnyRole(roles, Permissions.VIEW_ADMIN);
  const canManageProjects = hasAnyRole(roles, Permissions.MANAGE_PROJECTS);
  const canManageCommunications = hasAnyRole(roles, Permissions.MANAGE_COMMUNICATIONS);
  const canManageDepartments = hasAnyRole(roles, Permissions.MANAGE_DEPARTMENTS);
  const canManageEvents = hasAnyRole(roles, Permissions.MANAGE_EVENTS);
  // Dashboard, My Portal and Events are visible to every member; staff sections
  // are gated so members don't see (and 403 against) admin-only modules.
  const menuItems: MenuProps['items'] = [
    { key: 'dashboard', icon: <DashboardOutlined />, label: 'Executive Dashboard' },
    { key: 'portal', icon: <UserOutlined />, label: 'My Portal' },
    ...(canManageMembers ? [{ key: 'membership', icon: <TeamOutlined />, label: 'Membership' }] : []),
    ...(canManageGiving || canPostAccounting ? [{ key: 'accounting', icon: <BankOutlined />, label: 'Accounting & Giving' }] : []),
    ...(canManageProjects ? [{ key: 'projects', icon: <ProjectOutlined />, label: 'Projects' }] : []),
    ...(canManageCommunications ? [{ key: 'communications', icon: <MailOutlined />, label: 'Communication Hub' }] : []),
    ...(canManageEvents ? [{ key: 'attendance', icon: <AuditOutlined />, label: 'Attendance' }] : []),
    ...(canManageDepartments ? [{ key: 'departments', icon: <FundProjectionScreenOutlined />, label: 'Departments' }] : []),
    { key: 'events', icon: <CalendarOutlined />, label: 'Events' },
    ...(canViewAdmin ? [{ key: 'admin', icon: <SafetyCertificateOutlined />, label: 'Admin' }] : [])
  ];
  const contributionRows = dashboard.recentContributions.length
    ? dashboard.recentContributions.map((contribution) => ({
        key: contribution.id,
        fund: contribution.fund,
        member: contribution.member,
        amount: contribution.amount,
        channel: contribution.channel,
        status: contribution.status,
        receiptNumber: contribution.receiptNumber
      }))
    : fallbackContributionRows;
  const givingTrendData = dashboard.givingTrend.length ? dashboard.givingTrend.map((point) => ({
    month: point.month,
    value: Math.round(point.value / 1000) / 1000
  })) : [{ month: 'No data', value: 0 }];
  const channelAllocation = dashboard.givingByChannel.length ? dashboard.givingByChannel : [{ type: 'No data', value: 1, count: 0 }];
  const attendanceTrendData = [
    { label: 'Members', value: dashboard.members },
    { label: 'Check-ins', value: dashboard.attendance }
  ];
  const fundOptions = (fundsQuery.data?.length
    ? fundsQuery.data
    : [
        { code: 'TITHE', name: 'Tithe' },
        { code: 'OFFERING', name: 'Combined Offering' },
        { code: 'BUILDING', name: 'Building Fund' }
      ]).map((fund) => ({ label: fund.name, value: fund.code }));
  const assetAccounts = (accountsQuery.data ?? []).filter((account) => account.type === 'ASSET');
  const revenueAccounts = (accountsQuery.data ?? []).filter((account) => account.type === 'REVENUE');
  const orgUnitOptions = (orgUnitsQuery.data ?? []).map((orgUnit) => ({
    label: `${orgUnit.code} - ${orgUnit.name}`,
    value: orgUnit.id
  }));
  const defaultOrgUnitId = orgUnitsQuery.data?.[0]?.id;
  const memberRows = membersQuery.data ?? [];
  const journalRows = journalEntriesQuery.data ?? [];
  const accountsByType = (accountsQuery.data ?? []).reduce<Record<string, number>>((acc, account) => {
    acc[account.type] = (acc[account.type] ?? 0) + 1;
    return acc;
  }, {});

  const contributionColumns = buildContributionColumns({ isMobile, canManageGiving, openReconcileModal });
  const memberColumns = buildMemberColumns();
  const accountColumns = buildAccountColumns();
  const journalColumns = buildJournalColumns();

  React.useEffect(() => {
    const token = window.localStorage.getItem('churchke.token');
    setHasToken(Boolean(token));
    if (token) {
      loadCurrentUser()
        .then((user) => {
          setCurrentUser(user);
          setHasToken(true);
        })
        .catch(() => {
          setCurrentUser(null);
          setHasToken(false);
        });
    }
    const handleAuthExpired = () => {
      setHasToken(false);
      setCurrentUser(null);
      queryClient.clear();
      message.warning('Session expired. Sign in again.');
    };
    window.addEventListener('churchke.auth-expired', handleAuthExpired);
    return () => window.removeEventListener('churchke.auth-expired', handleAuthExpired);
  }, [queryClient]);

  const connectDemoData = async () => {
    await demoLogin();
    const user = await loadCurrentUser();
    setCurrentUser(user);
    setHasToken(true);
    await Promise.all([
      dashboardQuery.refetch(),
      fundsQuery.refetch(),
      accountsQuery.refetch(),
      orgUnitsQuery.refetch(),
      membersQuery.refetch(),
      journalEntriesQuery.refetch()
    ]);
  };

  const submitContribution = (values: RecordContributionInput) => {
    recordContributionMutation.mutate(values);
  };

  function openReconcileModal(row: ContributionRow) {
    setSelectedContribution(row);
    const defaultAsset = assetAccounts.find((account) => row.channel === 'MPESA' && account.name.toLowerCase().includes('m-pesa')) ?? assetAccounts[0];
    const defaultRevenue = revenueAccounts.find((account) => row.fund === 'Tithe' && account.name.toLowerCase().includes('tithe'))
      ?? revenueAccounts.find((account) => row.fund === 'Building Fund' && account.name.toLowerCase().includes('building'))
      ?? revenueAccounts[0];
    reconcileForm.setFieldsValue({
      assetAccountId: defaultAsset?.id,
      revenueAccountId: defaultRevenue?.id
    });
    setReconcileModalOpen(true);
  }

  const submitReconciliation = (values: ReconcileContributionInput) => {
    reconcileContributionMutation.mutate(values);
  };

  const submitMember = (values: CreateMemberInput) => {
    createMemberMutation.mutate(values);
  };

  const submitJournalEntry = (values: ManualJournalForm) => {
    postJournalEntryMutation.mutate(values);
  };

  const submitLogin = (values: LoginInput) => {
    loginMutation.mutate(values);
  };

  const signOut = () => {
    logout();
    setHasToken(false);
    setCurrentUser(null);
    queryClient.clear();
    message.success('Signed out');
  };

  return (
    <ConfigProvider theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
      <Layout className="erp-shell">
        <Sider width={272} breakpoint="lg" collapsedWidth="0" className="erp-sider">
          <div className="brand">
            <BankOutlined />
            <span>ChurchKE ERP</span>
          </div>
          <Menu mode="inline" selectedKeys={[activeSection]} items={menuItems} onClick={({ key }) => {
            setActiveSection(key as ActiveSection);
          }} />
        </Sider>
        <Layout>
          <Header className="erp-header">
            <Space direction="vertical" size={0} className="tenant-block">
              <Text type="secondary" className="org-path">Division / Union / Conference / District / Church</Text>
              <Title level={4}>{activeTenantName}</Title>
            </Space>
            <Space className="header-actions">
              <Segmented options={['light', 'dark']} value={themeMode} onChange={(value) => setThemeMode(value as 'light' | 'dark')} />
              {hasToken ? (
                <Button onClick={signOut}>Sign Out</Button>
              ) : (
                <Button type="primary" onClick={() => {
                  loginForm.setFieldsValue({ email: 'treasurer@churchke.test', password: 'ChurchKE123!' });
                  setLoginModalOpen(true);
                }}>Sign In</Button>
              )}
              {currentUser && <Tag color="blue">{currentUser.roleNames.join(', ') || currentUser.name}</Tag>}
              <Badge count={7}>
                <Button icon={<MailOutlined />} />
              </Badge>
              <Avatar icon={<UserOutlined />} />
            </Space>
          </Header>
          <Content className="erp-content">
            {activeSection === 'dashboard' ? (
              <DashboardView
                dashboard={dashboard}
                contributionRows={contributionRows}
                contributionColumns={contributionColumns}
                givingTrendData={givingTrendData}
                channelAllocation={channelAllocation}
                attendanceTrendData={attendanceTrendData}
                chartHeight={chartHeight}
                attendanceChartHeight={attendanceChartHeight}
                isMobile={isMobile}
                hasToken={hasToken}
                canManageGiving={canManageGiving}
                connectDemoData={connectDemoData}
                openContributionDrawer={() => setDrawerOpen(true)}
                openBatchModal={() => setModalOpen(true)}
              />
            ) : activeSection === 'membership' ? (
              <MembershipView
                dashboard={dashboard}
                members={memberRows}
                orgUnits={orgUnitsQuery.data ?? []}
                memberColumns={memberColumns}
                isMobile={isMobile}
                hasToken={hasToken}
                canManageMembers={canManageMembers}
                isLoading={membersQuery.isFetching}
                connectDemoData={connectDemoData}
                onSearch={setMemberSearch}
                openMemberDrawer={() => {
                  memberForm.setFieldsValue({ orgUnitId: defaultOrgUnitId, gender: 'UNDISCLOSED', status: 'ACTIVE' });
                  setMemberDrawerOpen(true);
                }}
              />
            ) : activeSection === 'accounting' ? (
              <Tabs
                defaultActiveKey="giving"
                items={[
                  {
                    key: 'giving',
                    label: (
                      <span>
                        <DollarOutlined /> Giving
                      </span>
                    ),
                    children: (
                      <Card
                        className="section"
                        title="Treasury Workbench"
                        extra={
                          <Space>
                            {!hasToken && <Button onClick={connectDemoData}>Connect Demo Data</Button>}
                            <Button disabled={!canManageGiving} onClick={() => setModalOpen(true)}>Approve Batch</Button>
                            <Button type="primary" disabled={!canManageGiving} onClick={() => setDrawerOpen(true)}>Record Gift</Button>
                          </Space>
                        }
                      >
                        <Table
                          columns={contributionColumns}
                          dataSource={contributionRows}
                          pagination={{ pageSize: 8, size: isMobile ? 'small' : 'default' }}
                          scroll={{ x: 720 }}
                          size={isMobile ? 'small' : 'middle'}
                        />
                      </Card>
                    )
                  },
                  {
                    key: 'ledger',
                    label: (
                      <span>
                        <BankOutlined /> Ledger
                      </span>
                    ),
                    children: (
                      <AccountingView
                        accounts={accountsQuery.data ?? []}
                        journals={journalRows}
                        accountsByType={accountsByType}
                        accountColumns={accountColumns}
                        journalColumns={journalColumns}
                        isMobile={isMobile}
                        hasToken={hasToken}
                        canPostAccounting={canPostAccounting}
                        accountsLoading={accountsQuery.isFetching}
                        journalsLoading={journalEntriesQuery.isFetching}
                        connectDemoData={connectDemoData}
                        openJournalDrawer={() => {
                          journalForm.setFieldsValue({
                            source: 'MANUAL',
                            debitAccountId: assetAccounts[0]?.id,
                            creditAccountId: revenueAccounts[0]?.id
                          });
                          setJournalDrawerOpen(true);
                        }}
                      />
                    )
                  }
                ]}
              />
            ) : activeSection === 'portal' ? (
              <PortalView />
            ) : activeSection === 'projects' ? (
              <ProjectsView />
            ) : activeSection === 'communications' ? (
              <CommunicationsView />
            ) : activeSection === 'attendance' ? (
              <AttendanceView />
            ) : activeSection === 'departments' ? (
              <DepartmentsView />
            ) : activeSection === 'events' ? (
              <EventsView />
            ) : activeSection === 'admin' ? (
              <AdminView />
            ) : null}
          </Content>
        </Layout>
      </Layout>

      <nav className="mobile-nav" aria-label="Primary">
        <button type="button" className={`mobile-nav-item ${activeSection === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveSection('dashboard')}><DashboardOutlined /><span>Home</span></button>
        <button type="button" className={`mobile-nav-item ${activeSection === 'membership' ? 'active' : ''}`} onClick={() => setActiveSection('membership')}><TeamOutlined /><span>Members</span></button>
        <button type="button" className={`mobile-nav-item ${activeSection === 'accounting' ? 'active' : ''}`} onClick={() => setActiveSection('accounting')}><DollarOutlined /><span>Giving</span></button>
        <button type="button" className={`mobile-nav-item ${activeSection === 'events' ? 'active' : ''}`} onClick={() => setActiveSection('events')}><CalendarOutlined /><span>Events</span></button>
        <button type="button" className={`mobile-nav-item ${activeSection === 'portal' ? 'active' : ''}`} onClick={() => setActiveSection('portal')}><UserOutlined /><span>Portal</span></button>
      </nav>

      <ContributionDrawer
        form={form}
        open={drawerOpen}
        width={isMobile ? '100%' : 420}
        fundOptions={fundOptions}
        loading={recordContributionMutation.isPending}
        onClose={() => setDrawerOpen(false)}
        onSubmit={submitContribution}
      />

      <MemberDrawer
        form={memberForm}
        open={memberDrawerOpen}
        width={isMobile ? '100%' : 460}
        orgUnitOptions={orgUnitOptions}
        orgUnitsLoading={orgUnitsQuery.isLoading}
        loading={createMemberMutation.isPending}
        onClose={() => setMemberDrawerOpen(false)}
        onSubmit={submitMember}
      />

      <JournalEntryDrawer
        form={journalForm}
        open={journalDrawerOpen}
        width={isMobile ? '100%' : 480}
        accounts={accountsQuery.data ?? []}
        accountsLoading={accountsQuery.isLoading}
        loading={postJournalEntryMutation.isPending}
        onClose={() => setJournalDrawerOpen(false)}
        onSubmit={submitJournalEntry}
      />

      <Modal title="Approve Treasury Batch" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => setModalOpen(false)}>
        <p>Approving this batch posts balanced journal entries, locks receipt numbers, and writes an audit event.</p>
      </Modal>

      <LoginModal
        form={loginForm}
        open={loginModalOpen}
        loading={loginMutation.isPending}
        onCancel={() => setLoginModalOpen(false)}
        onSubmit={submitLogin}
      />

      <ReconcileContributionModal
        form={reconcileForm}
        open={reconcileModalOpen}
        loading={reconcileContributionMutation.isPending}
        selectedContribution={selectedContribution}
        assetAccounts={assetAccounts}
        revenueAccounts={revenueAccounts}
        accountsLoading={accountsQuery.isLoading}
        onCancel={() => setReconcileModalOpen(false)}
        onSubmit={submitReconciliation}
      />
    </ConfigProvider>
  );
}
