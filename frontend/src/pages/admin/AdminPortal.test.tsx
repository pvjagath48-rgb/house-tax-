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
import { UnauthorizedPage } from '../UnauthorizedPage';
import { AdminAssessmentsPage } from './AdminAssessmentsPage';
import { AdminDashboardPage } from './AdminDashboardPage';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminPaymentsPage } from './AdminPaymentsPage';
import { AdminReportsPage } from './AdminReportsPage';
import { AdminSettingsPage } from './AdminSettingsPage';
import { AdminTaxRulesPage } from './AdminTaxRulesPage';
import { AdminVerificationPage } from './AdminVerificationPage';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

const ADMIN_ROLES = ['admin', 'super_admin'] as const;

const CITIZEN_USER = {
  id: 'cit-1',
  email: 'citizen@example.com',
  full_name: 'Ravi Kumar',
  phone: '+91 9876543210',
  address: '10 Park Ave',
  role: 'citizen' as const,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const ADMIN_USER = {
  ...CITIZEN_USER,
  id: 'adm-1',
  email: 'admin@municipality.gov.in',
  full_name: 'Meera Nair',
  role: 'admin' as const,
};

const SUPER_ADMIN_USER = {
  ...CITIZEN_USER,
  id: 'sup-1',
  email: 'super@municipality.gov.in',
  full_name: 'Arjun Dev',
  role: 'super_admin' as const,
};

const SAMPLE_PROP = {
  id: 'prop-100',
  property_number: 'NIV-2026-PEND0001',
  owner_id: 'cit-1',
  ward_id: 'ward-1',
  address_line: '88 Residency Road',
  city: 'Bengaluru',
  postal_code: '560001',
  property_type: 'residential',
  usage_category: 'self_occupied',
  built_up_area_sqft: 1500,
  land_area_sqft: 2000,
  construction_year: 2022,
  floors: 2,
  verification_status: 'pending',
  rejection_reason: null,
  verified_by: null,
  verified_at: null,
  is_archived: false,
  created_at: '2026-02-01T00:00:00Z',
  updated_at: '2026-02-01T00:00:00Z',
};

const SAMPLE_RULE = {
  id: 'rule-100',
  rule_name: 'Residential Standard 2026',
  version: 1,
  ward_id: null,
  property_type: 'residential',
  usage_category: 'self_occupied',
  calculation_method: 'area_rate',
  base_rate_per_sqft: 3,
  land_rate_per_sqft: 1,
  fixed_charge: 0,
  rebate_percent: 10,
  penalty_percent: 5,
  effective_from: '2026-01-01',
  effective_to: null,
  due_date_days: 90,
  is_active: true,
  created_by: 'adm-1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function renderWithAdminRouter(initialRoute: string, currentUser: UserProfile = ADMIN_USER) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { user: currentUser }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/auth/login') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string };
      const signedUser = body.email?.includes('citizen') ? CITIZEN_USER : ADMIN_USER;
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            user: signedUser,
            session: { accessToken: 'tok-1', refreshToken: 'ref-1' },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/auth/logout')) {
      return new Response(JSON.stringify({ success: true, message: 'OK', data: {}, meta: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/admin/dashboard/overview')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            totalCitizens: 42,
            totalProperties: 58,
            approvedProperties: 50,
            pendingPropertyApprovals: 8,
            totalAssessedTax: 200000,
            totalSuccessfulCollections: 183000,
            outstandingTax: 17000,
            collectionPercentage: 91.5,
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/dashboard/collections')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [{ month: '2026-04', totalCollected: 95000, transactionCount: 12 }],
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/dashboard/properties')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            total: 58,
            byPropertyType: [{ propertyType: 'residential', count: 40 }],
            byVerificationStatus: [{ status: 'approved', count: 50 }],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/dashboard/wards') || url.endsWith('/admin/wards')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [
            {
              wardId: 'ward-1',
              wardCode: 'WARD-01',
              wardName: 'Central Civic',
              zone: 'Central',
              propertyCount: 58,
              totalAssessed: 200000,
              totalCollected: 183000,
              outstandingDues: 17000,
            },
          ],
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/dashboard/recent-activity')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [],
          meta: { page: 1, limit: 6, total: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/properties/prop-100/approve') && method === 'PATCH') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Approved',
          data: { property: { ...SAMPLE_PROP, verification_status: 'approved' } },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/properties/prop-100') && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            property: SAMPLE_PROP,
            documents: [],
            owner: CITIZEN_USER,
            ward: {
              id: 'ward-1',
              code: 'WARD-01',
              name: 'Central Civic',
              zone: 'Central',
              is_active: true,
            },
            assessments: [],
            verificationLogs: [],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/properties')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [{ ...SAMPLE_PROP, verification_status: 'approved' }],
          meta: { page: 1, limit: 15, total: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/tax/rules')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: [SAMPLE_RULE], meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/assessments/preview') && method === 'POST') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Preview',
          data: {
            property: SAMPLE_PROP,
            rule: SAMPLE_RULE,
            financialYear: '2026-2027',
            dueDate: '2026-08-01',
            calculation: {
              taxableValue: 6500,
              baseTax: 6500,
              rebateAmount: 650,
              penaltyAmount: 0,
              totalPayable: 5850,
              items: [
                {
                  item_code: 'BUILT_UP',
                  label: 'Built-up Charge',
                  amount: 6500,
                  item_type: 'charge',
                },
              ],
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/assessments') && method === 'POST') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Created',
          data: {
            assessment: {
              id: 'assess-99',
              assessment_number: 'ASSESS-2026-NEW99',
              property_id: 'prop-100',
              owner_id: 'cit-1',
              tax_rule_id: 'rule-100',
              rule_version: 1,
              financial_year: '2026-2027',
              calculation_inputs: {},
              rule_snapshot: {},
              taxable_value: 6500,
              base_tax: 6500,
              rebate_amount: 650,
              penalty_amount: 0,
              total_payable: 5850,
              amount_paid: 0,
              outstanding_amount: 5850,
              due_date: '2026-08-01',
              status: 'unpaid',
              issued_by: 'adm-1',
              created_at: '2026-04-01T00:00:00Z',
              updated_at: '2026-04-01T00:00:00Z',
            },
            items: [],
          },
          meta: {},
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/assessments')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [],
          meta: { page: 1, limit: 15, total: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/payments')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [
            {
              id: 'pay-1',
              assessment_id: 'assess-1',
              citizen_id: 'cit-1',
              idempotency_key: 'idem-1',
              provider: 'simulated',
              is_simulated: true,
              gateway_order_id: 'SIM_ORD_1001',
              gateway_payment_id: 'SIM_PAY_1001',
              gateway_signature: null,
              amount: 5850,
              currency: 'INR',
              status: 'verified',
              payment_method: 'upi_simulated',
              failure_reason: null,
              verified_at: '2026-04-05T00:00:00Z',
              created_at: '2026-04-05T00:00:00Z',
              updated_at: '2026-04-05T00:00:00Z',
              property_number: 'NIV-2026-PEND0001',
              financial_year: '2026-2027',
              citizen_name: 'Ravi Kumar',
              citizen_email: 'citizen@example.com',
            },
          ],
          meta: { page: 1, limit: 15, total: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/defaulters')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [],
          meta: { page: 1, limit: 5, total: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/reports') && url.includes('format=csv')) {
      return new Response('col1,col2\nval1,val2', {
        status: 200,
        headers: { 'Content-Type': 'text/csv' },
      });
    }

    if (url.includes('/admin/reports')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [
            {
              assessment_number: 'ASSESS-2026-1',
              financial_year: '2026-2027',
              total_payable: 5850,
            },
          ],
          meta: { category: 'tax_assessment', count: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/settings')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            platformName: 'NIVARA — Digital Property Tax Management System',
            supportEmail: 'support@nivara.local',
            activeFinancialYear: '2026-2027',
            defaultDueDays: 90,
            remindersEnabled: true,
            simulatedPaymentsBanner: true,
            environment: 'test',
            simulatedPaymentsEnabled: true,
            razorpayConfigured: false,
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/users')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [CITIZEN_USER, ADMIN_USER, SUPER_ADMIN_USER],
          meta: {},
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
                <Route path="/unauthorized" element={<UnauthorizedPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/verification"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminVerificationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/tax-rules"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminTaxRulesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/assessments"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminAssessmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminPaymentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/reports"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminSettingsPage />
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

describe('Phase 8 Admin Dashboard & Municipal Management System', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('redirects citizen accounts from /admin/dashboard to /unauthorized', async () => {
    setStoredSession({ accessToken: 'tok-cit', refreshToken: 'ref-cit' });
    renderWithAdminRouter('/admin/dashboard', CITIZEN_USER);

    expect(await screen.findByText(/Unauthorized Portal Access/i)).toBeInTheDocument();
  });

  it('blocks citizen login attempts on /admin/login', async () => {
    renderWithAdminRouter('/admin/login', CITIZEN_USER);
    fireEvent.change(screen.getByLabelText(/Administrator Email/i), {
      target: { value: 'citizen@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'Secret123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Admin Console/i }));

    expect(
      await screen.findByText(
        /Citizen accounts cannot sign in to the Municipal Administration Console/i,
      ),
    ).toBeInTheDocument();
  });

  it('loads Admin Overview KPIs and enforces backend verification workflows (approve & reject reason validation)', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    renderWithAdminRouter('/admin/dashboard', ADMIN_USER);

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('91.5%')).toBeInTheDocument();

    cleanup();
    renderWithAdminRouter('/admin/verification', ADMIN_USER);
    const rejectBtn = await screen.findByRole('button', { name: /Reject with Reason/i });

    fireEvent.click(rejectBtn);
    fireEvent.click(screen.getByRole('button', { name: /Submit Rejection/i }));
    expect(
      await screen.findByText(/Rejection reason must be at least 10 characters/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
    const approveBtn = await screen.findByRole('button', { name: /Approve Submission/i });
    fireEvent.click(approveBtn);
    expect(await screen.findByText(/Application Approved/i)).toBeInTheDocument();
  });

  it('displays Tax Rules and creates Tax Assessments only via backend calculation preview', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    renderWithAdminRouter('/admin/tax-rules', ADMIN_USER);
    expect(await screen.findByText('Residential Standard 2026')).toBeInTheDocument();

    cleanup();
    renderWithAdminRouter('/admin/assessments', ADMIN_USER);
    fireEvent.click(await screen.findByRole('button', { name: /Generate Assessment/i }));

    await screen.findByRole('option', { name: /NIV-2026-PEND0001/i });
    const propSelect = await screen.findByLabelText(/Approved Property/i);
    fireEvent.change(propSelect, { target: { value: 'prop-100' } });

    fireEvent.click(screen.getByRole('button', { name: /Preview Server Calculation/i }));
    expect(await screen.findByText(/Backend Calculation Preview/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Issue Assessment/i }));
    expect(await screen.findByText(/ASSESS-2026-NEW99 issued/i)).toBeInTheDocument();
  });

  it('renders payment ledger without manual status override, exports CSV reports, and restricts Super Admin settings', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    renderWithAdminRouter('/admin/payments', ADMIN_USER);
    expect(await screen.findByText('SIM_PAY_1001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark Paid/i })).not.toBeInTheDocument();

    cleanup();
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:test'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    try {
      const { fetchMock } = renderWithAdminRouter('/admin/reports', ADMIN_USER);
      expect(await screen.findByText('ASSESS-2026-1')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('format=csv'),
          expect.anything(),
        );
      });
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: origCreateObjectUrl,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: origRevokeObjectUrl,
      });
    }

    cleanup();
    renderWithAdminRouter('/admin/settings', ADMIN_USER);
    expect(await screen.findByText(/Read-Only Governance Mode/i)).toBeInTheDocument();

    cleanup();
    renderWithAdminRouter('/admin/settings', SUPER_ADMIN_USER);
    expect(await screen.findByText(/Privileged User Role Management/i)).toBeInTheDocument();
  });
});
