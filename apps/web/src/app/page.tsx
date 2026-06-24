'use client';

import React from 'react';
import axios from 'axios';
import {
  AuditOutlined,
  BankOutlined,
  CalendarOutlined,
  DashboardOutlined,
  DollarOutlined,
  FundProjectionScreenOutlined,
  LogoutOutlined,
  MailOutlined,
  ProjectOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UsergroupAddOutlined,
  UserOutlined
} from '@ant-design/icons';
import {
  Avatar,
  Badge,
  Button,
  ConfigProvider,
  Dropdown,
  Form,
  Grid,
  Layout,
  Card,
  Modal,
  Segmented,
  Space,
  Spin,
  Table,
  Tabs,
  Typography,
  App,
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
import { can, canAny, isStaff } from '@/lib/permissions';
import { useAppStore } from '@/lib/store';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { AppSidebar } from '@/components/AppSidebar';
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
import GroupsView from '@/features/groups/GroupsView';
import EventsView from '@/features/events/EventsView';
import AdminView from '@/features/admin/AdminView';
import type { ContributionRow, ManualJournalForm } from '@/features/types';
import type { ActiveSection } from '@/lib/store';

const { Header, Content } = Layout;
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
  const { message } = App.useApp();
  const [form] = Form.useForm<RecordContributionInput>();
  const [reconcileForm] = Form.useForm<ReconcileContributionInput>();
  const [memberForm] = Form.useForm<CreateMemberInput>();
  const [journalForm] = Form.useForm<ManualJournalForm>();
  const [loginForm] = Form.useForm<LoginInput>();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [memberDrawerOpen, setMemberDrawerOpen] = React.useState(false);
  const [journalDrawerOpen, setJournalDrawerOpen] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [reconcileModalOpen, setReconcileModalOpen] = React.useState(false);
  const [selectedContribution, setSelectedContribution] = React.useState<ContributionRow | null>(null);
  const [memberSearch, setMemberSearch] = React.useState('');
  const [hasToken, setHasToken] = React.useState(false);
  // Auth gate: `authChecked` flips true once we've inspected the stored token
  // (and resolved the user if present), so we can show a spinner instead of
  // flashing the login screen on reload for an already-signed-in user.
  const [authChecked, setAuthChecked] = React.useState(false);
  const [demoLoading, setDemoLoading] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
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
    onError: (error) => {
      // A 400 is a validation failure (e.g. password too short); surface the
      // server's reason. A 401 is genuinely bad credentials.
      if (axios.isAxiosError(error) && error.response?.status === 400) {
        const detail = error.response.data?.message;
        message.error(Array.isArray(detail) ? detail[0] : detail ?? 'Please check your details and try again');
      } else {
        message.error('Invalid email or password');
      }
    }
  });
  const dashboard = dashboardQuery.data ?? fallbackDashboard;
  // Denomination-agnostic org hierarchy path (e.g. "Division / Union / … / Church"
  // for SDA, "Province / Diocese / … / Parish" for Catholic), driven by the
  // tenant's configured org levels rather than a hardcoded SDA string.
  const orgPath = (currentUser?.tenant?.orgLevels ?? []).map((level) => level.name).join(' / ');
  // Configurable membership statuses for this tenant's tradition. Fall back to a
  // minimal universal set if the tenant predates status definitions.
  const memberStatusList = currentUser?.tenant?.memberStatuses?.length
    ? currentUser.tenant.memberStatuses
    : [
        { key: 'ACTIVE', name: 'Active', color: 'green', countsAsActive: true },
        { key: 'VISITOR', name: 'Visitor', color: 'blue', countsAsActive: false },
        { key: 'INACTIVE', name: 'Inactive', color: 'gold', countsAsActive: false }
      ];
  const memberStatusOptions = memberStatusList.map((status) => ({ label: status.name, value: status.key }));
  const memberStatusMap = Object.fromEntries(
    memberStatusList.map((status) => [status.key, { name: status.name, color: status.color }])
  );
  const canManageGiving = can(currentUser, 'giving:write');
  const canManageMembers = can(currentUser, 'members:write');
  const canPostAccounting = canAny(currentUser, ['accounting:post', 'accounting:read']);
  const canViewAdmin = can(currentUser, 'admin:view');
  const canManageProjects = can(currentUser, 'projects:write');
  const canManageCommunications = can(currentUser, 'communications:write');
  const canManageDepartments = can(currentUser, 'departments:write');
  const canManageGroups = can(currentUser, 'groups:write');
  const canRecordAttendance = can(currentUser, 'attendance:record');
  // The Executive Dashboard is a staff overview — anyone holding a capability
  // beyond the baseline member portal sees it; plain members get My Portal.
  const canViewDashboard = isStaff(currentUser);
  // Navigation is organised into role-gated groups. My Portal and Events are
  // visible to every member; staff sections (including the Executive Dashboard)
  // are gated so members don't see (and 403 against) staff-only modules. Empty
  // groups are dropped so the sidebar never shows a header with nothing under it.
  const navGroups: { key: string; label: string; children: { key: ActiveSection; icon: React.ReactNode; label: string; show: boolean }[] }[] = [
    {
      key: 'overview',
      label: 'Overview',
      children: [
        { key: 'dashboard', icon: <DashboardOutlined />, label: 'Executive Dashboard', show: canViewDashboard },
        { key: 'portal', icon: <UserOutlined />, label: 'My Portal', show: true }
      ]
    },
    {
      key: 'people',
      label: 'People',
      children: [
        { key: 'membership', icon: <TeamOutlined />, label: 'Membership', show: canManageMembers },
        { key: 'groups', icon: <UsergroupAddOutlined />, label: 'Groups', show: canManageGroups },
        { key: 'attendance', icon: <AuditOutlined />, label: 'Attendance', show: canRecordAttendance },
        { key: 'departments', icon: <FundProjectionScreenOutlined />, label: 'Departments', show: canManageDepartments }
      ]
    },
    {
      key: 'finance',
      label: 'Finance',
      children: [
        { key: 'accounting', icon: <BankOutlined />, label: 'Accounting & Giving', show: canManageGiving || canPostAccounting },
        { key: 'projects', icon: <ProjectOutlined />, label: 'Projects', show: canManageProjects }
      ]
    },
    {
      key: 'engagement',
      label: 'Engagement',
      children: [
        { key: 'communications', icon: <MailOutlined />, label: 'Communication Hub', show: canManageCommunications },
        { key: 'events', icon: <CalendarOutlined />, label: 'Events', show: true }
      ]
    },
    {
      key: 'administration',
      label: 'Administration',
      children: [
        { key: 'admin', icon: <SafetyCertificateOutlined />, label: 'Admin', show: canViewAdmin }
      ]
    }
  ];
  const menuItems: MenuProps['items'] = navGroups
    .map((group) => ({ ...group, children: group.children.filter((item) => item.show) }))
    .filter((group) => group.children.length > 0)
    .map((group) => ({
      key: group.key,
      type: 'group' as const,
      label: group.label,
      children: group.children.map(({ key, icon, label }) => ({ key, icon, label }))
    }));
  // Keep the active section within what the current role may view. The stored
  // default is 'dashboard', so a member (who can't see it) is moved to their
  // first available section — otherwise the content area would render a module
  // their sidebar deliberately hides.
  const allowedSections = navGroups.flatMap((group) => group.children).filter((item) => item.show).map((item) => item.key);
  const allowedSectionsKey = allowedSections.join('|');
  React.useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(activeSection)) {
      setActiveSection(allowedSections[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, allowedSectionsKey]);
  // Render against the allowed section so the content area never flashes a
  // hidden module (e.g. the dashboard for a member) before the effect above
  // syncs the store.
  const effectiveSection: ActiveSection = allowedSections.includes(activeSection)
    ? activeSection
    : allowedSections[0] ?? activeSection;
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
  const memberColumns = buildMemberColumns(memberStatusMap);
  const accountColumns = buildAccountColumns();
  const journalColumns = buildJournalColumns();

  React.useEffect(() => {
    const token = window.localStorage.getItem('churchke.token');
    if (token) {
      loadCurrentUser()
        .then((user) => {
          setCurrentUser(user);
          setHasToken(true);
        })
        .catch(() => {
          setCurrentUser(null);
          setHasToken(false);
        })
        .finally(() => setAuthChecked(true));
    } else {
      setHasToken(false);
      setAuthChecked(true);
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
    setDemoLoading(true);
    try {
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
    } catch {
      message.error('Could not load demo data');
    } finally {
      setDemoLoading(false);
    }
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
    setSidebarCollapsed(false);
    queryClient.clear();
    message.success('Signed out');
  };

  // While we resolve a stored token, show a spinner rather than flashing the
  // login screen at an already-signed-in user on reload.
  if (!authChecked) {
    return (
      <ConfigProvider theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
        <div className="app-loading">
          <Spin size="large" />
        </div>
      </ConfigProvider>
    );
  }

  // Everything past this point requires authentication.
  if (!hasToken) {
    return (
      <ConfigProvider theme={{ algorithm: theme.defaultAlgorithm }}>
        <LoginScreen
          form={loginForm}
          loading={loginMutation.isPending}
          demoLoading={demoLoading}
          onSubmit={submitLogin}
          onDemoLogin={connectDemoData}
        />
      </ConfigProvider>
    );
  }

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          // Drives the Layout (and our transparent header) background in both
          // modes, so the shell follows the theme instead of a hardcoded colour.
          colorBgLayout: isDark ? '#0f1623' : '#f6f8fb'
        },
        components: {
          // Layout.Header defaults to dark navy (#001529) regardless of the
          // algorithm; make it transparent so it inherits the layout background.
          Layout: { headerBg: 'transparent' }
        }
      }}
    >
      <Layout className="erp-shell">
        <AppSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
          menuItems={menuItems}
          activeSection={effectiveSection}
          onSelect={setActiveSection}
          tenantName={activeTenantName}
          orgPath={orgPath}
          currentUser={currentUser}
          onSignOut={signOut}
          darkMode={isDark}
        />
        <Layout>
          <Header className="erp-header">
            <Space direction="vertical" size={0} className="tenant-block">
              {orgPath && <Text type="secondary" className="org-path">{orgPath}</Text>}
              <Title level={4}>{activeTenantName}</Title>
            </Space>
            <Space className="header-actions">
              <Segmented options={['light', 'dark']} value={themeMode} onChange={(value) => setThemeMode(value as 'light' | 'dark')} />
              <Badge count={7}>
                <Button icon={<MailOutlined />} />
              </Badge>
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    { key: 'who', label: currentUser?.name ?? 'Member', disabled: true },
                    { key: 'role', label: currentUser?.roleNames.join(', ') || 'Member', disabled: true },
                    { type: 'divider' },
                    { key: 'signout', icon: <LogoutOutlined />, label: 'Sign Out' }
                  ],
                  onClick: ({ key }) => {
                    if (key === 'signout') signOut();
                  }
                }}
              >
                <Avatar icon={<UserOutlined />} style={{ cursor: 'pointer' }} />
              </Dropdown>
            </Space>
          </Header>
          <Content className="erp-content">
            {effectiveSection === 'dashboard' ? (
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
            ) : effectiveSection === 'membership' ? (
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
            ) : effectiveSection === 'accounting' ? (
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
            ) : effectiveSection === 'portal' ? (
              <PortalView />
            ) : effectiveSection === 'projects' ? (
              <ProjectsView />
            ) : effectiveSection === 'communications' ? (
              <CommunicationsView />
            ) : effectiveSection === 'attendance' ? (
              <AttendanceView />
            ) : effectiveSection === 'departments' ? (
              <DepartmentsView />
            ) : effectiveSection === 'groups' ? (
              <GroupsView />
            ) : effectiveSection === 'events' ? (
              <EventsView />
            ) : effectiveSection === 'admin' ? (
              <AdminView />
            ) : null}
          </Content>
        </Layout>
      </Layout>

      <nav className={`mobile-nav${isDark ? ' mobile-nav-dark' : ''}`} aria-label="Primary">
        <button type="button" className={`mobile-nav-item ${effectiveSection === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveSection('dashboard')}><DashboardOutlined /><span>Home</span></button>
        <button type="button" className={`mobile-nav-item ${effectiveSection === 'membership' ? 'active' : ''}`} onClick={() => setActiveSection('membership')}><TeamOutlined /><span>Members</span></button>
        <button type="button" className={`mobile-nav-item ${effectiveSection === 'accounting' ? 'active' : ''}`} onClick={() => setActiveSection('accounting')}><DollarOutlined /><span>Giving</span></button>
        <button type="button" className={`mobile-nav-item ${effectiveSection === 'events' ? 'active' : ''}`} onClick={() => setActiveSection('events')}><CalendarOutlined /><span>Events</span></button>
        <button type="button" className={`mobile-nav-item ${effectiveSection === 'portal' ? 'active' : ''}`} onClick={() => setActiveSection('portal')}><UserOutlined /><span>Portal</span></button>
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
        statusOptions={memberStatusOptions}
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
