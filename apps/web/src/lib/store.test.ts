import { describe, expect, it } from 'vitest';
import { useAppStore, type ActiveSection } from './store';

describe('useAppStore', () => {
  it('switches theme mode', () => {
    useAppStore.getState().setThemeMode('dark');
    expect(useAppStore.getState().themeMode).toBe('dark');
  });

  it('switches active section', () => {
    const sections: ActiveSection[] = [
      'dashboard',
      'portal',
      'membership',
      'accounting',
      'projects',
      'communications',
      'attendance',
      'departments',
      'events',
      'admin'
    ];

    sections.forEach((section) => {
      useAppStore.getState().setActiveSection(section);
      expect(useAppStore.getState().activeSection).toBe(section);
    });
  });

  it('stores the signed-in user', () => {
    useAppStore.getState().setCurrentUser({
      id: 'user-1',
      email: 'admin@example.com',
      name: 'Admin',
      roles: ['church_admin'],
      roleNames: ['Church Admin'],
      capabilities: ['members:write', 'giving:write'],
      tenant: { id: 'tenant-1', name: 'Demo Church', slug: 'demo' }
    });
    expect(useAppStore.getState().currentUser?.roles).toContain('church_admin');
    expect(useAppStore.getState().activeTenantName).toBe('Demo Church');
  });
});
