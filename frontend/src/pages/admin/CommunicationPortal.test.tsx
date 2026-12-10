import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { ToastProvider } from '../../components/feedback/Toast';
import { AuthProvider } from '../../context/AuthContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { setStoredSession } from '../../services/api';
import type { UserProfile } from '../../types/portal';
import { NotificationsPage } from '../portal/NotificationsPage';
import { AdminCommunicationsPage } from './AdminCommunicationsPage';
import { AdminNotificationTemplatesPage } from './AdminNotificationTemplatesPage';

const ADMIN_USER = {
  id: 'adm-comm-1',
  email: 'comms-admin@municipality.gov.in',
  full_name: 'Kiran Rao',
  phone: '+91 9800000001',
  address: 'Municipal HQ',
  role: 'admin' as const,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const CITIZEN_USER = {
  ...ADMIN_USER,
  id: 'cit-comm-1',
  email: 'citizen@example.com',
  full_name: 'Deepa Menon',
  role: 'citizen' as const,
};

function renderRoute(initialRoute: string, currentUser: UserProfile = ADMIN_USER) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  setStoredSession({ accessToken: 'tok-comm', refreshToken: 'ref-comm' });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { user: currentUser }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/notifications/unread-count')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { unreadCount: 2 }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/notification-preferences')) {
      const prefs = {
        user_id: currentUser.id,
        email_property_updates: true,
        email_assessment_updates: true,
        email_payment_updates: true,
        email_tax_reminders: method === 'PATCH' ? false : true,
        email_announcements: true,
        in_app_enabled: true,
        updated_at: '2026-04-01T00:00:00Z',
      };
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { preferences: prefs }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/notifications')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [
            {
              id: 'notif-1',
              user_id: currentUser.id,
              type: 'tax_assessment',
              category: 'assessment',
              title: 'New Tax Assessment Issued',
              message: 'FY 2026-2027 assessment generated.',
              entity_type: 'tax_assessment',
              entity_id: 'assess-1',
              is_read: false,
              read_at: null,
              created_at: '2026-04-01T00:00:00Z',
            },
          ],
          meta: { page: 1, limit: 15, total: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/communications/templates/welcome/preview')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            template: {
              name: 'welcome',
              label: 'Welcome to NIVARA',
              category: 'account',
              description: 'Citizen onboarding template',
            },
            rendered: {
              subject: 'Welcome to NIVARA — Digital Property Tax Platform',
              html: '<h1>Welcome to NIVARA</h1>',
              text: 'Welcome to NIVARA.',
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/communications/templates')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            templates: [
              {
                name: 'welcome',
                label: 'Welcome to NIVARA',
                category: 'account',
                description: 'Citizen onboarding template',
              },
            ],
            emailConfig: {
              configured: false,
              emailEnabled: false,
              liveDeliveryActive: false,
              mode: 'disabled',
              fromAddress: 'NIVARA <noreply@nivara.local>',
              warnings: [],
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/communications/deliv-failed-1/retry') && method === 'POST') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Retried',
          data: {
            communication: {
              id: 'deliv-failed-1',
              recipient_email: 'citizen@example.com',
              template_name: 'tax_assessment',
              subject: 'Tax Assessment Generated',
              delivery_status: 'sent',
              retry_count: 1,
              max_retries: 3,
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/communications')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [
            {
              id: 'deliv-failed-1',
              notification_id: 'notif-1',
              user_id: 'cit-comm-1',
              channel: 'email',
              category: 'assessment',
              recipient_email: 'citizen@example.com',
              template_name: 'tax_assessment',
              subject: 'Tax Assessment Generated',
              delivery_status: 'retrying',
              provider: 'disabled',
              provider_reference: null,
              retry_count: 0,
              max_retries: 3,
              next_retry_at: null,
              error_category: 'provider_unavailable',
              error_message: 'Timeout',
              created_at: '2026-04-01T00:00:00Z',
              sent_at: null,
            },
          ],
          meta: {
            page: 1,
            limit: 15,
            total: 1,
            emailConfig: {
              configured: false,
              emailEnabled: false,
              liveDeliveryActive: false,
              mode: 'disabled',
              fromAddress: 'NIVARA <noreply@nivara.local>',
              warnings: ['Outbound email delivery is disabled. In-app notifications remain active.'],
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ success: true, message: 'OK', data: [], meta: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  vi.stubGlobal('fetch', fetchMock);

  render(
    <ReducedMotionProvider>
      <ToastProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>
              <Routes>
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/communications"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'super_admin']}>
                      <AdminCommunicationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/notification-templates"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'super_admin']}>
                      <AdminNotificationTemplatesPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ToastProvider>
    </ReducedMotionProvider>,
  );

  return { fetchMock };
}

describe('Phase 10 Citizen Preferences & Admin Communication UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('displays categorized notifications and saves citizen notification preferences', async () => {
    const { fetchMock } = renderRoute('/notifications', CITIZEN_USER);

    expect(await screen.findByText('New Tax Assessment Issued')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Preferences/i }));

    const reminderCheckbox = await screen.findByLabelText(/Scheduled Upcoming Due/i);
    fireEvent.click(reminderCheckbox);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/notification-preferences'),
        expect.objectContaining({ method: 'PATCH' }),
      );
    });
  });

  it('renders Admin Communication Centre delivery logs, retries failed deliveries, and previews email templates', async () => {
    const { fetchMock } = renderRoute('/admin/communications', ADMIN_USER);

    expect(await screen.findByText('Tax Assessment Generated')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/admin/communications/deliv-failed-1/retry'),
        expect.objectContaining({ method: 'POST' }),
      );
    });

    cleanup();
    renderRoute('/admin/notification-templates', ADMIN_USER);
    expect(
      await screen.findByText(/Subject: Welcome to NIVARA — Digital Property Tax Platform/i),
    ).toBeInTheDocument();
  });
});
