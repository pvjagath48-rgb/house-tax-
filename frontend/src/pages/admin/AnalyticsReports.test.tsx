import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { ToastProvider } from '../../components/feedback/Toast';
import { AuthProvider } from '../../context/AuthContext';
import { ReducedMotionProvider } from '../../context/ReducedMotionContext';
import { setStoredSession } from '../../services/api';
import type { UserProfile } from '../../types/portal';
import { UnauthorizedPage } from '../UnauthorizedPage';
import { AdminAnalyticsPage } from './AdminAnalyticsPage';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminReportsPage } from './AdminReportsPage';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 640, height: 260 }}>{children}</div>
    ),
  };
});

const ADMIN_ROLES = ['admin', 'super_admin'] as const;

const CITIZEN_USER: UserProfile = {
  id: 'cit-1',
  email: 'citizen@example.com',
  full_name: 'Ravi Kumar',
  phone: '+91 9876543210',
  address: '10 Park Ave',
  role: 'citizen',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const ADMIN_USER: UserProfile = {
  ...CITIZEN_USER,
  id: 'adm-1',
  email: 'admin@nivara.local',
  full_name: 'Meera Nair',
  role: 'admin',
};

function renderPage(initialRoute: string, user: UserProfile = ADMIN_USER) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const jobsList = [
    {
      id: 'job-1',
      report_type: 'tax_assessment',
      requested_by: 'adm-1',
      requested_by_name: 'Meera Nair',
      filters: {},
      output_format: 'pdf',
      status: 'completed',
      file_path: 'reports/adm-1/job-1/nivara-tax_assessment.pdf',
      file_name: 'nivara-tax_assessment.pdf',
      mime_type: 'application/pdf',
      file_size_bytes: 4096,
      record_count: 12,
      error_message: null,
      created_at: '2026-12-10T10:00:00Z',
      completed_at: '2026-12-10T10:00:01Z',
      expires_at: '2026-12-17T10:00:01Z',
    },
  ];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.endsWith('/auth/me')) {
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { user }, meta: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/wards')) {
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

    if (url.includes('/admin/analytics/bundle')) {
      const hasFy = url.includes('financialYear=2026-2027');
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            overview: {
              totalRegisteredProperties: 58,
              totalVerifiedProperties: 50,
              totalPendingProperties: 8,
              totalRejectedProperties: 0,
              totalAssessedTax: 200000,
              grossPaymentCollections: 190000,
              totalRefunds: 7000,
              netCollections: 183000,
              outstandingTaxBalance: 17000,
              collectionEfficiency: 91.5,
              totalRegisteredCitizens: 42,
              comparisons: hasFy
                ? {
                    netCollections: {
                      previousValue: 150000,
                      changePercent: 22,
                      label: 'vs FY 2025-2026',
                    },
                  }
                : null,
              metadata: {
                timezone: 'Asia/Kolkata',
                financialYearStartMonth: 4,
                financialYearStartDay: 1,
                effectiveFrom: null,
                effectiveTo: null,
                currency: 'INR',
              },
            },
            collections: {
              granularity: url.includes('granularity=daily') ? 'daily' : 'monthly',
              timezone: 'Asia/Kolkata',
              series: [
                {
                  period: '2026-04',
                  grossCollected: 95000,
                  refunded: 2000,
                  netCollected: 93000,
                  transactionCount: 12,
                  previousPeriodNet: null,
                },
              ],
              summary: {
                totalGross: 95000,
                totalRefunds: 2000,
                totalNet: 93000,
                totalTransactions: 12,
                comparison: null,
              },
            },
            wards: [
              {
                wardId: 'ward-1',
                wardCode: 'WARD-01',
                wardName: 'Central Civic',
                zone: 'Central',
                propertyCount: 58,
                verifiedProperties: 50,
                assessedAmount: 200000,
                grossCollected: 190000,
                refundedAmount: 7000,
                netCollected: 183000,
                outstandingAmount: 17000,
                collectionEfficiency: 91.5,
              },
            ],
            properties: {
              total: 58,
              byPropertyType: [{ propertyType: 'residential', count: 40 }],
              byVerificationStatus: [{ status: 'approved', count: 50 }],
              byUsageCategory: [{ usageCategory: 'self_occupied', count: 45 }],
            },
            payments: {
              totalPayments: 20,
              capturedCount: 15,
              capturedAmount: 190000,
              pendingCount: 2,
              pendingAmount: 5000,
              failedCount: 1,
              failedAmount: 2000,
              refundedCount: 1,
              refundedAmount: 5000,
              partiallyRefundedCount: 1,
              partiallyRefundedAmount: 2000,
              byStatus: [{ status: 'captured', count: 15, amount: 190000 }],
              byMethod: [{ method: 'upi', count: 15, amount: 190000 }],
            },
            assessments: {
              totalAssessments: 40,
              cancelledAssessments: 2,
              averageAssessmentAmount: 5000,
              totalPayable: 200000,
              totalPaid: 183000,
              totalOutstanding: 17000,
              byStatus: [{ status: 'paid', count: 35, amount: 175000 }],
              trend: [{ period: '2026-04', count: 40, assessedAmount: 200000 }],
            },
            outstanding: {
              totalOutstanding: 17000,
              propertiesWithDuesCount: 6,
              assessmentsWithDuesCount: 6,
              ageingRules: { bucket1MaxDays: 30, bucket2MaxDays: 60, bucket3MaxDays: 90 },
              ageingBuckets: [{ key: 'bucket_1', label: '1-30 Days', count: 6, amount: 17000 }],
              byWard: [
                {
                  wardId: 'ward-1',
                  wardCode: 'WARD-01',
                  wardName: 'Central Civic',
                  outstandingAmount: 17000,
                  propertiesWithDues: 6,
                },
              ],
              topDefaulters: [],
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/overview')) {
      const hasFy = url.includes('financialYear=2026-2027');
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            totalRegisteredProperties: 58,
            totalVerifiedProperties: 50,
            totalPendingProperties: 8,
            totalRejectedProperties: 0,
            totalAssessedTax: 200000,
            grossPaymentCollections: 190000,
            totalRefunds: 7000,
            netCollections: 183000,
            outstandingTaxBalance: 17000,
            collectionEfficiency: 91.5,
            totalRegisteredCitizens: 42,
            comparisons: hasFy
              ? {
                  netCollections: {
                    previousValue: 150000,
                    changePercent: 22,
                    label: 'vs FY 2025-2026',
                  },
                }
              : null,
            metadata: {
              timezone: 'Asia/Kolkata',
              financialYearStartMonth: 4,
              financialYearStartDay: 1,
              effectiveFrom: null,
              effectiveTo: null,
              currency: 'INR',
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/collections')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            granularity: url.includes('granularity=daily') ? 'daily' : 'monthly',
            timezone: 'Asia/Kolkata',
            series: [
              {
                period: '2026-04',
                grossCollected: 95000,
                refunded: 2000,
                netCollected: 93000,
                transactionCount: 12,
                previousPeriodNet: null,
              },
            ],
            summary: {
              totalGross: 95000,
              totalRefunds: 2000,
              totalNet: 93000,
              totalTransactions: 12,
              comparison: null,
            },
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/wards')) {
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
              verifiedProperties: 50,
              assessedAmount: 200000,
              grossCollected: 190000,
              refundedAmount: 7000,
              netCollected: 183000,
              outstandingAmount: 17000,
              collectionEfficiency: 91.5,
            },
          ],
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/properties')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            total: 58,
            byPropertyType: [{ propertyType: 'residential', count: 40 }],
            byVerificationStatus: [{ status: 'approved', count: 50 }],
            byUsageCategory: [{ usageCategory: 'self_occupied', count: 45 }],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/payments')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            totalPayments: 20,
            capturedCount: 15,
            capturedAmount: 190000,
            pendingCount: 2,
            pendingAmount: 5000,
            failedCount: 1,
            failedAmount: 2000,
            refundedCount: 1,
            refundedAmount: 5000,
            partiallyRefundedCount: 1,
            partiallyRefundedAmount: 2000,
            byStatus: [{ status: 'captured', count: 15, amount: 190000 }],
            byMethod: [{ method: 'upi', count: 15, amount: 190000 }],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/assessments')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            totalAssessments: 40,
            cancelledAssessments: 2,
            averageAssessmentAmount: 5000,
            totalPayable: 200000,
            totalPaid: 183000,
            totalOutstanding: 17000,
            byStatus: [{ status: 'paid', count: 35, amount: 175000 }],
            trend: [{ period: '2026-04', count: 40, assessedAmount: 200000 }],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/analytics/outstanding')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: {
            totalOutstanding: 17000,
            propertiesWithDuesCount: 6,
            assessmentsWithDuesCount: 6,
            ageingRules: { bucket1MaxDays: 30, bucket2MaxDays: 60, bucket3MaxDays: 90 },
            ageingBuckets: [{ key: 'bucket_1', label: '1-30 Days', count: 6, amount: 17000 }],
            byWard: [
              {
                wardId: 'ward-1',
                wardCode: 'WARD-01',
                wardName: 'Central Civic',
                outstandingAmount: 17000,
                propertiesWithDues: 6,
              },
            ],
            topDefaulters: [],
          },
          meta: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/reports/jobs')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: jobsList,
          meta: { page: 1, limit: 20, total: jobsList.length },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.endsWith('/admin/reports/generate') && method === 'POST') {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'Report generation completed',
          data: {
            job: {
              ...jobsList[0],
              id: 'job-new',
              report_type: 'payment_reconciliation',
              output_format: 'xlsx',
              file_name: 'nivara-payment_reconciliation.xlsx',
            },
          },
          meta: {},
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.includes('/admin/reports/job-1/download')) {
      return new Response(new Blob(['%PDF-1.4']), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      });
    }

    if (url.includes('/admin/reports?')) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'OK',
          data: [{ AssessmentNumber: 'ASSESS-2026-100', TotalPayableINR: 5850 }],
          meta: {
            category: 'tax_assessment',
            count: 1,
            generatedAt: '10 Dec 2026',
            timezone: 'Asia/Kolkata',
            summaryMetrics: [{ label: 'Assessments', value: '1' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ success: true, message: 'OK', data: {}, meta: {} }), {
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
                  path="/admin/analytics"
                  element={
                    <ProtectedRoute
                      allowedRoles={ADMIN_ROLES}
                      redirectTo="/admin/login"
                      unauthorizedTo="/unauthorized"
                    >
                      <AdminAnalyticsPage />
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
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ToastProvider>
    </ReducedMotionProvider>,
  );

  return { fetchMock };
}

describe('Phase 11 Analytics Dashboard & Report Management Centre UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('blocks citizen users from /admin/analytics', async () => {
    setStoredSession({ accessToken: 'tok-cit', refreshToken: 'ref-cit' });
    renderPage('/admin/analytics', CITIZEN_USER);
    expect(await screen.findByText(/Unauthorized Portal Access/i)).toBeInTheDocument();
  });

  it('renders all 10 KPI cards, applies & resets filters, and switches collection granularity on /admin/analytics', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    const { fetchMock } = renderPage('/admin/analytics', ADMIN_USER);

    expect(
      await screen.findByText(/Advanced Financial & Property Analytics/i),
    ).toBeInTheDocument();

    // Verify KPI values rendered from backend
    expect(await screen.findByText('58')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('91.50%')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();

    // Apply Financial Year filter
    const fySelect = screen.getByLabelText(/Financial Year/i);
    fireEvent.change(fySelect, { target: { value: '2026-2027' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply Filters/i }));

    expect(await screen.findByText('FY: 2026-2027')).toBeInTheDocument();
    expect(await screen.findByText('+22.0%')).toBeInTheDocument();

    // Switch granularity to daily
    fireEvent.click(screen.getByRole('button', { name: 'daily' }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('granularity=daily'),
        expect.anything(),
      );
    });

    // Clear active filter via Reset Filters
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    await waitFor(() => {
      expect(screen.queryByText('FY: 2026-2027')).not.toBeInTheDocument();
    });
  });

  it('displays 13 report templates, generates report jobs, and supports secure download on /admin/reports', async () => {
    setStoredSession({ accessToken: 'tok-adm', refreshToken: 'ref-adm' });
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:report'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    try {
      const { fetchMock } = renderPage('/admin/reports', ADMIN_USER);

      expect(await screen.findByText(/Report Catalog \(13 Reports\)/i)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Payment Reconciliation Report/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Refund Report/i })).toBeInTheDocument();
      expect(await screen.findByText('ASSESS-2026-100')).toBeInTheDocument();

      // Generate a report job
      fireEvent.click(screen.getByRole('button', { name: /Payment Reconciliation Report/i }));
      fireEvent.click(screen.getByRole('button', { name: /Generate Report/i }));
      expect(await screen.findByText(/Report Generated & Stored/i)).toBeInTheDocument();

      // Download existing completed job from history
      fireEvent.click(screen.getByRole('button', { name: /^Download$/i }));
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/admin/reports/job-1/download?mode=stream'),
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
  });
});
