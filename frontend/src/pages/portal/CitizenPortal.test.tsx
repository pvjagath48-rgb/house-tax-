import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { ToastProvider } from '../../components/feedback/Toast';
import { AuthProvider } from '../../context/AuthContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { setStoredSession } from '../../services/api';
import { LoginPage } from '../auth/LoginPage';
import { RegisterPage } from '../auth/RegisterPage';
import { AssessmentDetailPage } from './AssessmentDetailPage';
import { AssessmentsListPage } from './AssessmentsListPage';
import { CitizenDashboardPage } from './CitizenDashboardPage';
import { PaymentsPage } from './PaymentsPage';
import { PropertiesListPage } from './PropertiesListPage';
import { ReceiptDetailPage } from './ReceiptDetailPage';
import { ReceiptsListPage } from './ReceiptsListPage';
import { RegisterPropertyPage } from './RegisterPropertyPage';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

const CITIZEN_USER = {
  id: 'user-1',
  email: 'ananya@example.com',
  full_name: 'Ananya Rao',
  phone: '+91 9876543210',
  address: '42 Emerald Way',
  role: 'citizen' as const,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const SAMPLE_PROPERTY = {
  id: 'prop-1',
  property_number: 'NIV-2026-ABCD1234',
  property_name: 'Emerald Villa',
  owner_id: 'user-1',
  ward_id: '11111111-1111-4111-8111-111111111111',
  address_line: '42 Emerald Way',
  city: 'Bengaluru',
  postal_code: '560001',
  property_type: 'residential' as const,
  usage_category: 'self_occupied' as const,
  built_up_area_sqft: 1800,
  land_area_sqft: 2400,
  construction_year: 2022,
  floors: 2,
  verification_status: 'approved' as const,
  rejection_reason: null,
  verified_by: 'admin-1',
  verified_at: '2026-02-01T00:00:00Z',
  is_archived: false,
  created_at: '2026-01-15T00:00:00Z',
  updated_at: '2026-02-01T00:00:00Z',
};

const SAMPLE_ASSESSMENT = {
  id: 'assess-1',
  assessment_number: 'ASSESS-2026-11223344',
  property_id: 'prop-1',
  owner_id: 'user-1',
  tax_rule_id: 'rule-1',
  rule_version: 1,
  financial_year: '2026-2027',
  calculation_inputs: { builtUpAreaSqft: 1800, landAreaSqft: 2400 },
  rule_snapshot: { rule_name: 'Residential Standard', calculation_method: 'area_rate' },
  taxable_value: 7200,
  base_tax: 7200,
  rebate_amount: 720,
  penalty_amount: 0,
  total_payable: 6480,
  amount_paid: 0,
  outstanding_amount: 6480,
  due_date: '2026-12-31',
  status: 'unpaid' as const,
  issued_by: 'admin-1',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

const SAMPLE_RECEIPT = {
  id: 'rcpt-1',
  receipt_number: 'RCPT-2026-99887766',
  payment_id: 'pay-1',
  assessment_id: 'assess-1',
  property_id: 'prop-1',
  citizen_id: 'user-1',
  financial_year: '2026-2027',
  amount_paid: 6480,
  payment_date: '2026-04-01T10:00:00Z',
  payment_reference: 'SIM_PAY_001',
  transaction_status: 'verified',
  is_simulated: true,
  receipt_snapshot: {
    citizenName: 'Ananya Rao',
    citizenEmail: 'ananya@example.com',
    propertyNumber: 'NIV-2026-ABCD1234',
    propertyAddress: '42 Emerald Way, Bengaluru',
  },
  created_at: '2026-04-01T10:00:00Z',
};

function okJson(data: unknown, meta: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ success: true, message: 'OK', data, meta }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderPortal(initialPath: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ReducedMotionProvider>
      <ToastProvider>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <MemoryRouter
              initialEntries={[initialPath]}
              future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
            >
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <CitizenDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/properties"
                  element={
                    <ProtectedRoute>
                      <PropertiesListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/properties/register"
                  element={
                    <ProtectedRoute>
                      <RegisterPropertyPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/assessments"
                  element={
                    <ProtectedRoute>
                      <AssessmentsListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/assessments/:id"
                  element={
                    <ProtectedRoute>
                      <AssessmentDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/payments"
                  element={
                    <ProtectedRoute>
                      <PaymentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/receipts"
                  element={
                    <ProtectedRoute>
                      <ReceiptsListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/receipts/:id"
                  element={
                    <ProtectedRoute>
                      <ReceiptDetailPage />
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
}

describe('NIVARA Citizen Portal Flows (Phase 7)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('logs in citizen, redirects to /dashboard, and logs out cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return okJson({
          user: CITIZEN_USER,
          session: { accessToken: 'tok-1', refreshToken: 'ref-1' },
        });
      }
      if (url.includes('/properties'))
        return okJson([SAMPLE_PROPERTY], { page: 1, limit: 50, total: 1 });
      if (url.includes('/assessments'))
        return okJson([SAMPLE_ASSESSMENT], { page: 1, limit: 50, total: 1 });
      if (url.includes('/payments')) return okJson([], { page: 1, limit: 20, total: 0 });
      if (url.includes('/notifications')) return okJson([], { page: 1, limit: 20, total: 0 });
      if (url.endsWith('/auth/logout')) return okJson({ loggedOut: true });
      return okJson({});
    });

    renderPortal('/login');

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'ananya@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'ValidPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In to Portal' }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Ananya Rao/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Citizen Login' })).toBeInTheDocument();
    });
  });

  it('registers a citizen and enters the portal with the returned session', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/register')) {
        return okJson({
          user: {
            id: CITIZEN_USER.id,
            email: CITIZEN_USER.email,
            role: 'citizen',
            emailConfirmed: true,
          },
          session: { accessToken: 'tok-registered', refreshToken: 'ref-registered' },
        });
      }
      if (url.endsWith('/auth/me')) return okJson({ user: CITIZEN_USER });
      if (url.includes('/properties'))
        return okJson([SAMPLE_PROPERTY], { page: 1, limit: 50, total: 1 });
      if (url.includes('/assessments'))
        return okJson([SAMPLE_ASSESSMENT], { page: 1, limit: 50, total: 1 });
      if (url.includes('/payments')) return okJson([], { page: 1, limit: 20, total: 0 });
      if (url.includes('/notifications')) return okJson([], { page: 1, limit: 20, total: 0 });
      return okJson({});
    });

    renderPortal('/register');
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Ananya Rao' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'ananya@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Residential Address/i), {
      target: { value: '42 Emerald Way' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'ValidPass123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: 'ValidPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Citizen Account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Ananya Rao/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Verify Your Email/i)).not.toBeInTheDocument();
  });

  it('restores session, displays assessments and detailed server-side breakdown', async () => {
    setStoredSession({ accessToken: 'tok-1', refreshToken: 'ref-1' });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return okJson({ user: CITIZEN_USER });
      if (url.includes('/assessments/assess-1')) {
        return okJson({
          assessment: SAMPLE_ASSESSMENT,
          items: [
            {
              id: 'item-1',
              assessment_id: 'assess-1',
              item_code: 'BUILT_UP_TAX',
              label: 'Built-up area (1800 sq.ft × 4)',
              amount: 7200,
              item_type: 'charge',
              metadata: {},
              created_at: '2026-03-01T00:00:00Z',
            },
          ],
        });
      }
      if (url.includes('/assessments'))
        return okJson([SAMPLE_ASSESSMENT], { page: 1, limit: 100, total: 1 });
      if (url.includes('/properties'))
        return okJson([SAMPLE_PROPERTY], { page: 1, limit: 100, total: 1 });
      return okJson([]);
    });

    renderPortal('/assessments');

    await waitFor(() => {
      expect(screen.getByText('NIV-2026-ABCD1234')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Breakdown' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tax Calculation Breakdown' }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Built-up area (1800 sq.ft × 4)')).toBeInTheDocument();
  });

  it('handles simulated payment order, cancellation, verification, and receipt PDF download', async () => {
    setStoredSession({ accessToken: 'tok-1', refreshToken: 'ref-1' });

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-pdf');
    const revokeObjectUrlSpy = vi.fn();
    window.URL.createObjectURL = createObjectUrlSpy;
    window.URL.revokeObjectURL = revokeObjectUrlSpy;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return okJson({ user: CITIZEN_USER });
      if (url.includes('/assessments'))
        return okJson([SAMPLE_ASSESSMENT], { page: 1, limit: 100, total: 1 });
      if (url.includes('/properties'))
        return okJson([SAMPLE_PROPERTY], { page: 1, limit: 100, total: 1 });
      if (url.endsWith('/payments/create-order')) {
        return okJson({
          payment: {
            id: 'pay-1',
            assessment_id: 'assess-1',
            citizen_id: 'user-1',
            idempotency_key: 'idem-1',
            provider: 'simulated',
            is_simulated: true,
            gateway_order_id: 'SIM_ORD_001',
            gateway_payment_id: null,
            gateway_signature: null,
            amount: 6480,
            currency: 'INR',
            status: 'created',
            payment_method: null,
            failure_reason: null,
            verified_at: null,
            created_at: '2026-04-01T00:00:00Z',
            updated_at: '2026-04-01T00:00:00Z',
          },
          isSimulated: true,
          idempotentReplay: false,
          simulatedCheckout: {
            notice: 'SIMULATED DEMO',
            samplePaymentId: 'SIM_PAY_001',
            sampleSignature: 'sig-123',
          },
        });
      }
      if (url.endsWith('/payments/verify')) {
        return okJson({
          payment: { id: 'pay-1', status: 'verified', is_simulated: true },
          receipt: SAMPLE_RECEIPT,
          alreadyProcessed: false,
        });
      }
      if (url.endsWith('/receipts/rcpt-1/download')) {
        return new Response(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }), {
          status: 200,
        });
      }
      return okJson([]);
    });

    renderPortal('/payments');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Proceed to Payment Order' })).toBeEnabled();
    });

    // Create order & cancel first
    fireEvent.click(screen.getByRole('button', { name: 'Proceed to Payment Order' }));
    await waitFor(() => {
      expect(screen.getByText(/SIM_ORD_001/)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Payment' }));
    expect(screen.getByText(/Payment was cancelled before completion/i)).toBeInTheDocument();

    // Create order & verify
    fireEvent.click(screen.getByRole('button', { name: 'Proceed to Payment Order' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Complete Simulated Verification' }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Complete Simulated Verification' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Payment verified server-side and digital receipt issued/i),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => {
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('navigates through the 5-step RegisterProperty wizard and submits property', async () => {
    setStoredSession({ accessToken: 'tok-1', refreshToken: 'ref-1' });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return okJson({ user: CITIZEN_USER });
      if (url.endsWith('/public/wards')) {
        return okJson([
          {
            id: '11111111-1111-4111-8111-111111111111',
            code: 'WARD-01',
            name: 'Central Civic',
            zone: 'Central',
            is_active: true,
          },
        ]);
      }
      if (url.endsWith('/properties')) return okJson({ property: SAMPLE_PROPERTY });
      return okJson([]);
    });

    renderPortal('/properties/register');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /WARD-01/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Property Name/i), {
      target: { value: 'Emerald Villa' },
    });
    fireEvent.change(screen.getByLabelText(/Municipal Ward/i), {
      target: { value: '11111111-1111-4111-8111-111111111111' },
    });
    fireEvent.change(screen.getByLabelText(/Property Address/i), {
      target: { value: '42 Emerald Way' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Bengaluru' } });
    fireEvent.change(screen.getByLabelText(/Postal Code/i), { target: { value: '560001' } });
    fireEvent.change(screen.getByLabelText(/Land Area/i), { target: { value: '2400' } });
    fireEvent.change(screen.getByLabelText(/Built-up Area/i), { target: { value: '1800' } });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(screen.getByText(/Step 2 · Ownership Information/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(screen.getByText(/Step 3 · Document Upload/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(screen.getByText(/Step 4 · Review & Submit/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit Property Registration' }));
    await waitFor(() => {
      expect(screen.getByText('Registration Submitted')).toBeInTheDocument();
    });
    expect(screen.getByText('NIV-2026-ABCD1234')).toBeInTheDocument();
  });
});
