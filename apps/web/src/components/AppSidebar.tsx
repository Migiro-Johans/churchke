'use client';

import React from 'react';
import {
  BankOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined
} from '@ant-design/icons';
import { Avatar, Button, Layout, Menu, Tag, Tooltip, Typography } from 'antd';
import type { MenuProps } from 'antd';
import type { ActiveSection } from '@/lib/store';

const { Sider } = Layout;
const { Text } = Typography;

type SidebarUser = {
  name: string;
  roleNames: string[];
};

type AppSidebarProps = {
  collapsed: boolean;
  onToggleCollapse: () => void;
  menuItems: MenuProps['items'];
  activeSection: ActiveSection;
  onSelect: (key: ActiveSection) => void;
  tenantName: string;
  orgPath: string;
  currentUser: SidebarUser | null;
  onSignOut: () => void;
  darkMode: boolean;
};

export function AppSidebar({
  collapsed,
  onToggleCollapse,
  menuItems,
  activeSection,
  onSelect,
  tenantName,
  orgPath,
  currentUser,
  onSignOut,
  darkMode
}: AppSidebarProps) {
  const roleLabel = currentUser?.roleNames.join(', ') || 'Member';
  // Sider defaults to a dark navy theme regardless of the app's algorithm,
  // which leaves the brand/org/profile text invisible in light mode. Follow
  // the active theme so backgrounds and text tokens always match.
  const sidebarTheme = darkMode ? 'dark' : 'light';

  return (
    <Sider
      width={272}
      collapsedWidth={80}
      collapsed={collapsed}
      trigger={null}
      theme={sidebarTheme}
      className="erp-sider"
    >
      <div className="sider-inner">
        <div className="brand">
          {!collapsed && (
            <span className="brand-id">
              <BankOutlined className="brand-mark" />
              <span className="brand-name">ChurchKE ERP</span>
            </span>
          )}
          <Button
            type="text"
            size="small"
            className="collapse-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={onToggleCollapse}
          />
        </div>

        {!collapsed && (
          <div className="sider-org">
            <Text type="secondary" className="sider-org-label">Active church</Text>
            <Text strong className="sider-org-name">{tenantName}</Text>
            {orgPath && (
              <Text type="secondary" className="sider-org-path">
                {orgPath}
              </Text>
            )}
          </div>
        )}

        <div className="sider-menu">
          <Menu
            theme={sidebarTheme}
            mode="inline"
            selectedKeys={[activeSection]}
            items={menuItems}
            onClick={({ key }) => onSelect(key as ActiveSection)}
          />
        </div>

        <div className="sider-footer">
          {collapsed ? (
            <Tooltip title={`${currentUser?.name ?? 'Member'} — Sign out`} placement="right">
              <Button type="text" className="profile-collapsed" onClick={onSignOut} aria-label="Sign out">
                <Avatar size="small" icon={<UserOutlined />} />
              </Button>
            </Tooltip>
          ) : (
            <div className="profile-card">
              <Avatar icon={<UserOutlined />} />
              <div className="profile-meta">
                <Text strong className="profile-name" ellipsis>
                  {currentUser?.name ?? 'Member'}
                </Text>
                <Tag color="blue" className="profile-role">{roleLabel}</Tag>
              </div>
              <Tooltip title="Sign out">
                <Button
                  type="text"
                  className="profile-signout"
                  icon={<LogoutOutlined />}
                  onClick={onSignOut}
                  aria-label="Sign out"
                />
              </Tooltip>
            </div>
          )}
        </div>
      </div>
    </Sider>
  );
}
