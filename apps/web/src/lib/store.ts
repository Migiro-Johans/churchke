import { create } from 'zustand';

type ThemeMode = 'light' | 'dark';
export type ActiveSection =
  | 'dashboard'
  | 'portal'
  | 'membership'
  | 'accounting'
  | 'projects'
  | 'communications'
  | 'attendance'
  | 'departments'
  | 'groups'
  | 'events'
  | 'admin';

type AuthUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  roleNames: string[];
  // Effective capabilities resolved from the user's roles — the UI gates on these.
  capabilities: string[];
  tenant: {
    id: string;
    name: string;
    slug: string;
    denomination?: string | null;
    worshipDay?: string | null;
    orgLevels?: Array<{ key: string; name: string; rank: number }>;
    memberStatuses?: Array<{ key: string; name: string; color: string; countsAsActive: boolean }>;
  };
};

type AppState = {
  themeMode: ThemeMode;
  activeSection: ActiveSection;
  activeTenantName: string;
  currentUser: AuthUser | null;
  setThemeMode: (themeMode: ThemeMode) => void;
  setActiveSection: (activeSection: ActiveSection) => void;
  setCurrentUser: (currentUser: AuthUser | null) => void;
};

export const useAppStore = create<AppState>((set) => ({
  themeMode: 'light',
  activeSection: 'dashboard',
  activeTenantName: 'Nairobi Central Church',
  currentUser: null,
  setThemeMode: (themeMode) => set({ themeMode }),
  setActiveSection: (activeSection) => set({ activeSection }),
  setCurrentUser: (currentUser) => set({
    currentUser,
    activeTenantName: currentUser?.tenant.name ?? 'Nairobi Central Church'
  })
}));
