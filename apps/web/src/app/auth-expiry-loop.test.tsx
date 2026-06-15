// @vitest-environment happy-dom
// Proves the 401 "auth-expired" storm no longer loops. Uses the REAL lib/api
// interceptor (only axios is mocked, to reject every request with 401).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('axios', () => {
  const makeInstance = () => {
    const resHandlers: { onF: (v: unknown) => unknown; onR: (e: unknown) => unknown }[] = [];
    const run = () => {
      let p: Promise<unknown> = Promise.reject({ response: { status: 401 } });
      for (const h of resHandlers) p = p.then(h.onF, h.onR);
      return p;
    };
    const instance = {
      interceptors: {
        request: { use: () => {} },
        response: { use: (onF: never, onR: never) => resHandlers.push({ onF, onR }) }
      },
      get: () => run(),
      post: () => run()
    };
    return instance;
  };
  return { default: { create: makeInstance } };
});

import HomePage from './page';
import { useAppStore } from '@/lib/store';

const user = {
  id: 'u1', email: 'm@x.test', name: 'Grace', roles: ['member'], roleNames: ['Member'],
  tenant: { id: 't1', name: 'Demo', slug: 'demo' }, mfaEnabled: false
};

describe('401 auth-expired storm', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        clear: () => store.clear()
      },
      configurable: true
    });
    window.localStorage.setItem('churchke.token', 'expired');
    useAppStore.getState().setCurrentUser(user as never);
    useAppStore.getState().setActiveSection('projects'); // always-on new view, no charts
  });

  it('does not infinite-loop when every request 401s', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(String(a[0])); });
    let threw: unknown = null;
    try {
      await act(async () => {
        render(<React.StrictMode><QueryClientProvider client={client}><HomePage /></QueryClientProvider></React.StrictMode>);
        await new Promise((r) => setTimeout(r, 300));
      });
    } catch (e) { threw = e; }
    spy.mockRestore();
    cleanup();
    const loop = errors.find((e) => /Maximum update depth|getSnapshot should be cached/i.test(e));
    if (threw) console.log('THREW:', (threw as Error)?.message?.slice(0, 200));
    if (loop) console.log('LOOP DETECTED:', loop.slice(0, 200));
    expect(threw).toBeNull();
    expect(loop).toBeUndefined();
  });
});
