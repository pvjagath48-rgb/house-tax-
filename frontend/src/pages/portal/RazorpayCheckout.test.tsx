import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/feedback/Toast';
import { AuthProvider } from '../../context/AuthContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { setStoredSession } from '../../services/api';
import { PaymentsPage } from './PaymentsPage';

const CITIZEN_USER = {
  id: 'cit-rzp-1',
  email: 'payer@example.com',
  full_name: 'Nikhil Sharma',
  phone: '+919900112233',
  address: '15 Park Circle',
  role: 'citizen' as const,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const SAMPLE_PROP = {
  id: 'prop-rzp-1',
  property_number: 'NIV-2026-RZP001',
  owner_id: 'cit-rzp-1',
  ward_id: 'ward-1',
  address_line: '15 Park Circle',
  city: 'Bengaluru',
  postal_code: '560001',
  property_type: 'residential' as const,
  usage_category: 'self_occupied' as const,
  built_up_area_sqft: 1200,
  land_area_sqft: 1500,
  construction_year: 2021,
  floors: 2,
  verification_status: 'approved' as const,
  rejection_reason: null,
  verified_by: 'adm-1',
  verified_at: '2026-02-01T00:00:00Z',
  is_archived: false,
  created_at: '2026-01-10T00:00:00Z',
  updated_at: '2026-02-01T00:00:00Z',
};

const SAMPLE_ASSESSMENT = {
  id: 'assess-rzp-1',
  assessment_number: 'ASSESS-2026-RZP1',
  property_id: 'prop-rzp-1',
  owner_id: 'cit-rzp-1',
  tax_rule_id: 'rule-1',
  rule_version: 1,
  financial_year: '2026-2027',
  calculation_inputs: {},
  rule_snapshot: {},
  taxable_value: 3500,
  base_tax: 3500,
  rebate_amount: 0,
  penalty_amount: 0,
  total_payable: 3500,
  amount_paid: 0,
  outstanding_amount: 3500,
  due_date: '2026-12-31',
  status: 'unpaid' as const,
  issued_by: 'adm-1',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

function renderPayments(razorpayEnabled: boolean, simulatedPaymentsEnabled = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  setStoredSession({ accessToken: 'tok-rzp', refreshToken: 'ref-rzp' });

  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { user: CITIZEN_USER }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.endsWith('/payments/config')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            razorpayEnabled,
            razorpayMode: 'test',
            keyId: razorpayEnabled ? 'rzp_test_public_123' : null,
            webhookConfigured: razorpayEnabled,
            simulatedPaymentsEnabled,
            warnings: [],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.includes('/assessments')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [SAMPLE_ASSESSMENT],
          meta: { page: 1, limit: 100, total: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.includes('/properties')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [SAMPLE_PROP],
          meta: { page: 1, limit: 100, total: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.endsWith('/payments/create-order')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Order created',
          data: {
            payment: {
              id: 'pay-rzp-db-1',
              assessment_id: 'assess-rzp-1',
              citizen_id: 'cit-rzp-1',
              idempotency_key: 'idem-rzp-1',
              provider: 'razorpay',
              gateway_mode: 'test',
              is_simulated: false,
              gateway_order_id: 'order_rzp_liveui_1',
              gateway_payment_id: null,
              gateway_signature: null,
              amount: 3500,
              currency: 'INR',
              status: 'created',
              payment_method: null,
              failure_reason: null,
              verified_at: null,
              created_at: '2026-04-01T00:00:00Z',
              updated_at: '2026-04-01T00:00:00Z',
            },
            gatewayKeyId: 'rzp_test_public_123',
            checkout: {
              keyId: 'rzp_test_public_123',
              orderId: 'order_rzp_liveui_1',
              amountPaise: 350000,
              currency: 'INR',
              mode: 'test',
            },
            isSimulated: false,
            idempotentReplay: false,
          },
          meta: {},
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.endsWith('/payments/verify')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Verified',
          data: {
            payment: { id: 'pay-rzp-db-1', status: 'verified', is_simulated: false },
            receipt: {
              id: 'rcpt-rzp-1',
              receipt_number: 'RCPT-2026-RZP001',
              payment_id: 'pay-rzp-db-1',
              assessment_id: 'assess-rzp-1',
              property_id: 'prop-rzp-1',
              citizen_id: 'cit-rzp-1',
              financial_year: '2026-2027',
              amount_paid: 3500,
              payment_date: '2026-04-01T00:00:00Z',
              payment_reference: 'pay_RZP_UI_999',
              transaction_status: 'verified',
              is_simulated: false,
              receipt_snapshot: {},
              created_at: '2026-04-01T00:00:00Z',
            },
            alreadyProcessed: false,
          },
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
            <MemoryRouter initialEntries={['/payments']}>
              <Routes>
                <Route path="/payments" element={<PaymentsPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ToastProvider>
    </ReducedMotionProvider>,
  );

  return { fetchMock };
}

describe('Phase 9 Razorpay Checkout UI Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    delete window.Razorpay;
  });

  it('opens Razorpay Checkout with backend INR paise order and verifies signature on completion', async () => {
    let capturedOptions: {
      key: string;
      amount: number;
      currency: string;
      order_id: string;
      handler: (res: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => void;
    } | null = null;

    window.Razorpay = vi.fn().mockImplementation((opts) => {
      capturedOptions = opts;
      return {
        open: vi.fn(),
        close: vi.fn(),
        on: vi.fn(),
      };
    });

    renderPayments(true);

    const payBtn = await screen.findByRole('button', { name: 'Pay Now' });
    fireEvent.click(payBtn);

    await waitFor(() => {
      expect(window.Razorpay).toHaveBeenCalledTimes(1);
    });

    expect(capturedOptions).not.toBeNull();
    expect(capturedOptions!.amount).toBe(350000);
    expect(capturedOptions!.currency).toBe('INR');
    expect(capturedOptions!.order_id).toBe('order_rzp_liveui_1');

    act(() => {
      capturedOptions!.handler({
        razorpay_payment_id: 'pay_RZP_UI_999',
        razorpay_order_id: 'order_rzp_liveui_1',
        razorpay_signature: 'valid_hmac_hex',
      });
    });

    expect(
      await screen.findByText(/Payment verified server-side and digital receipt issued/i),
    ).toBeInTheDocument();
  });

  it('handles Razorpay Checkout popup cancellation cleanly without faking success', async () => {
    let onDismissCb: (() => void) | undefined;

    window.Razorpay = vi.fn().mockImplementation((opts) => {
      onDismissCb = opts.modal?.ondismiss;
      return {
        open: vi.fn(),
        close: vi.fn(),
        on: vi.fn(),
      };
    });

    renderPayments(true);
    const payBtn = await screen.findByRole('button', { name: 'Pay Now' });
    fireEvent.click(payBtn);

    await waitFor(() => {
      expect(onDismissCb).toBeTypeOf('function');
    });

    act(() => {
      onDismissCb!();
    });
    expect(
      await screen.findByText(/Razorpay Checkout popup was closed before completion/i),
    ).toBeInTheDocument();
  });

  it('explains missing server configuration gracefully when Razorpay keys are absent', async () => {
    renderPayments(false);

    const modeSelect = await screen.findByLabelText(/Payment Mode/i);
    fireEvent.change(modeSelect, { target: { value: 'razorpay' } });

    expect(await screen.findByText(/Razorpay Gateway Keys Not Configured/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pay Now' })).toBeDisabled();
  });

  it('defaults Payment Mode to razorpay when both Razorpay and simulated mode are disabled and encodes amount in UPI QR', async () => {
    renderPayments(false, false);

    const modeSelect = (await screen.findByLabelText(/Payment Mode/i)) as HTMLSelectElement;
    await waitFor(() => {
      expect(modeSelect.value).toBe('razorpay');
    });
    expect(screen.getByRole('button', { name: 'Pay Now' })).toBeDisabled();

    fireEvent.change(modeSelect, { target: { value: 'upi' } });
    const qrImg = (await screen.findByAltText(/UPI QR code/i)) as HTMLImageElement;
    expect(decodeURIComponent(qrImg.src)).toContain('am=3500.00');
    expect(decodeURIComponent(qrImg.src)).toContain('ASSESS-2026-RZP1');
  });
});
