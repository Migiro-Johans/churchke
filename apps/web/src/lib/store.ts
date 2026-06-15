import { create } from 'zustand';

type ThemeMode = 'light' | 'dark';
export type ActiveSection =
  | 'dashboard'
  | 'membership'
  | 'treasury'
  | 'accounting'
  | 'projects'
  | 'communications'
  | 'attendance'
  | 'departments'
  | 'events'
  | 'security';

type AuthUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  roleNames: string[];
  tenant: {
    id: string;
    name: string;
    slug: string;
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
