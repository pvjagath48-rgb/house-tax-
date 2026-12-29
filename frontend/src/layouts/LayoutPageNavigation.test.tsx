import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/feedback/Toast';
import { AuthProvider } from '../context/AuthContext';
import { ReducedMotionProvider } from '../context/ReducedMotionContext';
import { ThemeProvider } from '../context/ThemeContext';
import { setStoredSession } from '../services/api';
import type { UserProfile } from '../types/portal';
import { AdminLayout } from './AdminLayout';
import { CitizenLayout } from './CitizenLayout';

function ensureStorageShim() {
  if (typeof window === 'undefined' || window.localStorage) return;
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
    },
  });
}

const ADMIN_USER: UserProfile = {
  id: 'adm-1',
  email: 'admin@nivara.local',
  full_name: 'Meera Nair',
  phone: '+91 9876543210',
  address: 'Municipal HQ',
  role: 'admin',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const CITIZEN_USER: UserProfile = {
  ...ADMIN_USER,
  id: 'cit-1',
  email: 'citizen@nivara.local',
  full_name: 'Ravi Kumar',
  role: 'citizen',
};

function stubAuthFetch(user: UserProfile) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({ success: true, message: 'OK', data: { user }, meta: {} }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/admin/dashboard/overview')) {
        return new Response(
          JSON.stringify({
            success: true,
            message: 'OK',
            data: { pendingPropertyApprovals: 2 },
            meta: {},
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/notifications/unread-count')) {
        return new Response(
          JSON.stringify({ success: true, message: 'OK', data: { unreadCount: 1 }, meta: {} }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ success: true, message: 'OK', data: [], meta: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
}

describe('Nested Dashboard Layout Route Switching', () => {
  beforeEach(() => {
    ensureStorageShim();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('switches AdminLayout child routes without infinite re-renders and updates breadcrumbs/headerActions', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    stubAuthFetch(ADMIN_USER);

    let commitCount = 0;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <ReducedMotionProvider>
          <ToastProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <MemoryRouter initialEntries={['/admin/dashboard']}>
                  <Profiler
                    id="admin-layout"
                    onRender={() => {
                      commitCount += 1;
                    }}
                  >
                    <Routes>
                      <Route element={<AdminLayout />}>
                        <Route
                          path="/admin/dashboard"
                          element={
                            <AdminLayout
                              breadcrumbs={[
                                { label: 'Admin Console', to: '/admin/dashboard' },
                                { label: 'Dashboard Overview' },
                              ]}
                            >
                              <div>Overview Body</div>
                            </AdminLayout>
                          }
                        />
                        <Route
                          path="/admin/analytics"
                          element={
                            <AdminLayout
                              breadcrumbs={[
                                { label: 'Admin Console', to: '/admin/dashboard' },
                                { label: 'Advanced Analytics' },
                              ]}
                              headerActions={<button type="button">Open Report Centre</button>}
                            >
                              <div>Analytics Body</div>
                            </AdminLayout>
                          }
                        />
                      </Route>
                    </Routes>
                  </Profiler>
                </MemoryRouter>
              </AuthProvider>
            </QueryClientProvider>
          </ToastProvider>
        </ReducedMotionProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByText('Overview Body')).toBeInTheDocument();
    expect(screen.getByText('Dashboard Overview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open Report Centre' })).not.toBeInTheDocument();
    const initialCommits = commitCount;
    expect(initialCommits).toBeLessThan(15);

    fireEvent.click(screen.getByRole('link', { name: 'Analytics' }));
    expect(await screen.findByText('Analytics Body')).toBeInTheDocument();
    expect(screen.getByText('Advanced Analytics')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Report Centre' })).toBeInTheDocument();
    expect(commitCount - initialCommits).toBeLessThan(10);

    const beforeBack = commitCount;
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }));
    expect(await screen.findByText('Overview Body')).toBeInTheDocument();
    expect(screen.getByText('Dashboard Overview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open Report Centre' })).not.toBeInTheDocument();
    expect(commitCount - beforeBack).toBeLessThan(10);
  });

  it('switches CitizenLayout child routes cleanly without wiping breadcrumbs', async () => {
    setStoredSession({ accessToken: 'tok-cit', refreshToken: 'ref-cit' });
    stubAuthFetch(CITIZEN_USER);

    let commitCount = 0;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <ThemeProvider>
        <ReducedMotionProvider>
          <ToastProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <MemoryRouter initialEntries={['/dashboard']}>
                  <Profiler
                    id="citizen-layout"
                    onRender={() => {
                      commitCount += 1;
                    }}
                  >
                    <Routes>
                      <Route element={<CitizenLayout />}>
                        <Route
                          path="/dashboard"
                          element={
                            <CitizenLayout
                              breadcrumbs={[{ label: 'Citizen Portal' }, { label: 'Home View' }]}
                              headerActions={<button type="button">Register Property</button>}
                            >
                              <div>Citizen Home</div>
                            </CitizenLayout>
                          }
                        />
                        <Route
                          path="/payments"
                          element={
                            <CitizenLayout
                              breadcrumbs={[
                                { label: 'Citizen Portal', to: '/dashboard' },
                                { label: 'Tax Payments' },
                              ]}
                            >
                              <div>Payments Body</div>
                            </CitizenLayout>
                          }
                        />
                      </Route>
                    </Routes>
                  </Profiler>
                </MemoryRouter>
              </AuthProvider>
            </QueryClientProvider>
          </ToastProvider>
        </ReducedMotionProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByText('Citizen Home')).toBeInTheDocument();
    expect(screen.getByText('Home View')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register Property' })).toBeInTheDocument();
    expect(commitCount).toBeLessThan(15);

    fireEvent.click(screen.getByRole('link', { name: 'Payments' }));
    expect(await screen.findByText('Payments Body')).toBeInTheDocument();
    expect(screen.getByText('Tax Payments')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register Property' })).not.toBeInTheDocument();
  });
});
