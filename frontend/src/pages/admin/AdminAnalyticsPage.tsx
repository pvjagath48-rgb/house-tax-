import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  IndianRupee,
  Percent,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsFilterBar } from '../../components/admin/AnalyticsFilterBar';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { AnalyticsFilterParams, PeriodComparison } from '../../types/portal';
import { formatCurrencyExact, formatInteger } from '../../utils/formatters';

const PROPERTY_TYPE_COLORS = ['#00E58A', '#00A86B', '#65A8FF', '#F5B942', '#929B96'];
const VERIFICATION_COLORS: Record<string, string> = {
  approved: '#00D68F',
  pending: '#F5B942',
  rejected: '#FF5C5C',
};
const PAYMENT_STATUS_COLORS: Record<string, string> = {
  captured: '#00E58A',
  pending: '#F5B942',
  created: '#65A8FF',
  authorized: '#A78BFA',
  failed: '#FF5C5C',
  refunded: '#F97316',
  partially_refunded: '#38BDF8',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#101714',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '10px',
  color: '#F5F7F5',
  fontSize: '12px',
};

interface KpiTileProps {
  title: string;
  description: string;
  value: string;
  icon: ReactNode;
  comparison?: PeriodComparison;
  inverseTone?: boolean;
}

function KpiTile({
  title,
  description,
  value,
  icon,
  comparison,
  inverseTone = false,
}: KpiTileProps) {
  const pct = comparison?.changePercent;
  const hasChange = pct !== undefined && pct !== null;
  const isPositive = hasChange ? (inverseTone ? pct <= 0 : pct >= 0) : true;

  return (
    <PremiumCard className="flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="type-caption font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
            {title}
          </p>
        </div>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-emerald-primary)]">
          {icon}
        </span>
      </div>

      <div className="space-y-1.5">
        <p className="font-display text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {value}
        </p>
        {comparison && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {hasChange ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                  isPositive
                    ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
                    : 'bg-[var(--color-error-bg)] text-[var(--color-error)]'
                }`}
              >
                {pct >= 0 ? (
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                )}
                {pct >= 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
              </span>
            ) : (
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[var(--color-text-muted)]">
                Prev: {comparison.previousValue}
              </span>
            )}
            <span className="text-[var(--color-text-muted)]">{comparison.label}</span>
          </div>
        )}
      </div>

      <p className="type-caption text-[var(--color-text-muted)]">{description}</p>
    </PremiumCard>
  );
}

const EMPTY_FILTERS: AnalyticsFilterParams = {
  from: '',
  to: '',
  financialYear: '',
  month: '',
  quarter: '',
  wardId: '',
  propertyType: '',
  assessmentStatus: '',
  paymentStatus: '',
};

export function AdminAnalyticsPage() {
  const { notify } = useToast();
  const [draftFilters, setDraftFilters] = useState<AnalyticsFilterParams>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<AnalyticsFilterParams>(EMPTY_FILTERS);
  const [granularity, setGranularity] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | 'pdf' | null>(null);

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const overviewQuery = useQuery({
    queryKey: ['admin', 'analytics', 'overview', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsOverview(appliedFilters, signal),
  });

  const collectionsQuery = useQuery({
    queryKey: ['admin', 'analytics', 'collections', appliedFilters, granularity],
    queryFn: ({ signal }) =>
      adminService.getAnalyticsCollections({ ...appliedFilters, granularity }, signal),
  });

  const wardsAnalyticsQuery = useQuery({
    queryKey: ['admin', 'analytics', 'wards', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsWards(appliedFilters, signal),
  });

  const propertiesQuery = useQuery({
    queryKey: ['admin', 'analytics', 'properties', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsProperties(appliedFilters, signal),
  });

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'analytics', 'payments', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsPayments(appliedFilters, signal),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['admin', 'analytics', 'assessments', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsAssessments(appliedFilters, signal),
  });

  const outstandingQuery = useQuery({
    queryKey: ['admin', 'analytics', 'outstanding', appliedFilters],
    queryFn: ({ signal }) => adminService.getAnalyticsOutstanding(appliedFilters, signal),
  });

  const handleApplyFilters = () => {
    setAppliedFilters({ ...draftFilters });
  };

  const handleResetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
  };

  const handleClearSingle = (key: keyof AnalyticsFilterParams) => {
    const next = { ...appliedFilters, [key]: '' };
    setDraftFilters(next);
    setAppliedFilters(next);
  };

  const handleExportFiltered = async (format: 'csv' | 'xlsx' | 'pdf') => {
    setExporting(format);
    try {
      const blob = await adminService.downloadReport({
        category: 'ward_wise_collection',
        format,
        from: appliedFilters.from || undefined,
        to: appliedFilters.to || undefined,
        financialYear: appliedFilters.financialYear || undefined,
        month: appliedFilters.month || undefined,
        quarter: appliedFilters.quarter || undefined,
        wardId: appliedFilters.wardId || undefined,
        propertyType: appliedFilters.propertyType || undefined,
        assessmentStatus: appliedFilters.assessmentStatus || undefined,
        paymentStatus: appliedFilters.paymentStatus || undefined,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `NIVARA-analytics-summary.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify({
        tone: 'success',
        title: `Exported ${format.toUpperCase()}`,
        description: 'Filtered analytics summary exported from backend data.',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Export Failed',
        description: err instanceof ApiError ? err.message : 'Could not export filtered analytics.',
      });
    } finally {
      setExporting(null);
    }
  };

  const overview = overviewQuery.data;
  const collections = collectionsQuery.data;
  const wardAnalytics = wardsAnalyticsQuery.data ?? [];
  const propAnalytics = propertiesQuery.data;
  const paymentAnalytics = paymentsQuery.data;
  const assessmentAnalytics = assessmentsQuery.data;
  const outstandingAnalytics = outstandingQuery.data;

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Advanced Analytics' },
      ]}
      headerActions={
        <Link to="/admin/reports">
          <OutlineButton size="sm">Open Report Centre</OutlineButton>
        </Link>
      }
    >
      <div className="space-y-8">
        <div>
          <p className="type-caption font-semibold tracking-widest text-[var(--color-emerald-primary)] uppercase">
            Enterprise Revenue Intelligence
          </p>
          <h1 className="type-h1 mt-1 text-[var(--color-text-primary)]">
            Advanced Financial &amp; Property Analytics
          </h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Real-time database aggregations calculated in integer paise across captured payments,
            processed refunds, tax assessments, and ward-level ageing cohorts.
          </p>
        </div>

        <AnalyticsFilterBar
          draft={draftFilters}
          applied={appliedFilters}
          wards={wardsQuery.data ?? []}
          onDraftChange={setDraftFilters}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
          onClearSingle={handleClearSingle}
          onExportFiltered={(fmt) => void handleExportFiltered(fmt)}
          exportingFormat={exporting}
          timezoneLabel={overview?.metadata?.timezone ?? 'Asia/Kolkata'}
        />

        {/* 10 KPI Cards */}
        {overviewQuery.isError ? (
          <ErrorState
            title="Unable to load analytics KPIs"
            description={
              overviewQuery.error instanceof ApiError
                ? overviewQuery.error.message
                : 'Check your filter parameters and backend connectivity.'
            }
            onRetry={() => void overviewQuery.refetch()}
          />
        ) : overviewQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <PremiumCard key={i}>
                <SkeletonLoader lines={3} />
              </PremiumCard>
            ))}
          </div>
        ) : (
          <section aria-label="Key Performance Indicators">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <KpiTile
                title="Registered Properties"
                description="Active non-archived property records"
                value={formatInteger(overview?.totalRegisteredProperties ?? 0)}
                icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalRegisteredProperties}
              />
              <KpiTile
                title="Verified Properties"
                description="Approved and eligible for billing"
                value={formatInteger(overview?.totalVerifiedProperties ?? 0)}
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalVerifiedProperties}
              />
              <KpiTile
                title="Pending Properties"
                description="Awaiting administrative verification"
                value={formatInteger(overview?.totalPendingProperties ?? 0)}
                icon={<Clock className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalPendingProperties}
                inverseTone
              />
              <KpiTile
                title="Total Assessed Tax"
                description="Valid assessments (excludes cancelled)"
                value={formatCurrencyExact(overview?.totalAssessedTax ?? 0)}
                icon={<FileText className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalAssessedTax}
              />
              <KpiTile
                title="Gross Collections"
                description="Captured payments before refunds"
                value={formatCurrencyExact(overview?.grossPaymentCollections ?? 0)}
                icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.grossPaymentCollections}
              />
              <KpiTile
                title="Total Refunds"
                description="Successfully processed refunds"
                value={formatCurrencyExact(overview?.totalRefunds ?? 0)}
                icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalRefunds}
                inverseTone
              />
              <KpiTile
                title="Net Collections"
                description="Gross captured minus processed refunds"
                value={formatCurrencyExact(overview?.netCollections ?? 0)}
                icon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.netCollections}
              />
              <KpiTile
                title="Outstanding Balance"
                description="Unpaid demand on valid assessments"
                value={formatCurrencyExact(overview?.outstandingTaxBalance ?? 0)}
                icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.outstandingTaxBalance}
                inverseTone
              />
              <KpiTile
                title="Collection Efficiency"
                description="Net collections ÷ applicable assessed tax"
                value={`${(overview?.collectionEfficiency ?? 0).toFixed(2)}%`}
                icon={<Percent className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.collectionEfficiency}
              />
              <KpiTile
                title="Registered Citizens"
                description="Taxpayer accounts matching active filters"
                value={formatInteger(overview?.totalRegisteredCitizens ?? 0)}
                icon={<Users className="h-4 w-4" aria-hidden="true" />}
                comparison={overview?.comparisons?.totalRegisteredCitizens}
              />
            </div>
          </section>
        )}

        {/* A. Collection Trend (Full Width) */}
        <PremiumCard className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Collection Trend</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Gross, refunded, and net collections across {granularity} intervals (
                {collections?.timezone ?? 'Asia/Kolkata'})
              </p>
            </div>
            <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-1">
              {(['daily', 'monthly', 'yearly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`cursor-pointer rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    granularity === g
                      ? 'bg-[var(--color-emerald-primary)] text-[var(--color-text-inverse)]'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {collectionsQuery.isLoading ? (
            <SkeletonLoader lines={6} />
          ) : collectionsQuery.isError ? (
            <ErrorState
              title="Collection trend unavailable"
              description="Failed to load collection series."
              onRetry={() => void collectionsQuery.refetch()}
            />
          ) : !collections || collections.series.length === 0 ? (
            <EmptyState
              title="No captured collections for selected filters"
              description="Try expanding your date range or clearing status filters."
            />
          ) : (
            <div className="h-72 w-full" aria-label="Collection trend chart">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={collections.series}>
                  <defs>
                    <linearGradient id="netEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00E58A" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#00E58A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="period" stroke="#929B96" fontSize={12} />
                  <YAxis stroke="#929B96" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                  <Area
                    type="monotone"
                    dataKey="netCollected"
                    name="Net Collected (INR)"
                    stroke="#00E58A"
                    strokeWidth={2}
                    fill="url(#netEmeraldGrad)"
                  />
                  <Line
                    type="monotone"
                    dataKey="grossCollected"
                    name="Gross Collected (INR)"
                    stroke="#65A8FF"
                    strokeWidth={1.75}
                    dot={false}
                  />
                  {collections.series.some((s) => s.previousPeriodNet !== null) && (
                    <Line
                      type="monotone"
                      dataKey="previousPeriodNet"
                      name="Previous Period Net (INR)"
                      stroke="#F5B942"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </PremiumCard>

        {/* B. Ward-wise Collection & C. Property Distribution */}
        <div className="grid gap-6 lg:grid-cols-2">
          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Ward-wise Collection</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Assessed demand vs. net collected vs. outstanding balance per municipal ward
              </p>
            </div>
            {wardsAnalyticsQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : wardsAnalyticsQuery.isError ? (
              <ErrorState
                title="Ward analytics failed"
                description="Unable to load ward breakdown."
                onRetry={() => void wardsAnalyticsQuery.refetch()}
              />
            ) : wardAnalytics.length === 0 ? (
              <EmptyState
                title="No ward data available"
                description="No wards match the selected filters."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Ward-wise collection chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wardAnalytics}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="wardCode" stroke="#929B96" fontSize={12} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                    <Bar
                      dataKey="assessedAmount"
                      name="Assessed (INR)"
                      fill="#65A8FF"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="netCollected"
                      name="Net Collected (INR)"
                      fill="#00E58A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="outstandingAmount"
                      name="Outstanding (INR)"
                      fill="#F5B942"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Property Distribution</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Portfolio segmentation across residential, commercial, industrial, and other types
              </p>
            </div>
            {propertiesQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : propertiesQuery.isError ? (
              <ErrorState
                title="Property distribution failed"
                description="Unable to load property category breakdown."
                onRetry={() => void propertiesQuery.refetch()}
              />
            ) : !propAnalytics || propAnalytics.byPropertyType.length === 0 ? (
              <EmptyState
                title="No properties matched"
                description="Adjust ward or date filters to inspect property categories."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Property distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={propAnalytics.byPropertyType}
                      dataKey="count"
                      nameKey="propertyType"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={3}
                    >
                      {propAnalytics.byPropertyType.map((entry, idx) => (
                        <Cell
                          key={entry.propertyType}
                          fill={PROPERTY_TYPE_COLORS[idx % PROPERTY_TYPE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          {/* D. Payment Status */}
          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Payment Status</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Captured, pending, failed, refunded, and partially refunded transaction distribution
              </p>
            </div>
            {paymentsQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : paymentsQuery.isError ? (
              <ErrorState
                title="Payment status chart failed"
                description="Unable to load payment distribution."
                onRetry={() => void paymentsQuery.refetch()}
              />
            ) : !paymentAnalytics || paymentAnalytics.byStatus.length === 0 ? (
              <EmptyState
                title="No payment transactions found"
                description="No payments match the active filter selection."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Payment status chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paymentAnalytics.byStatus}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="status" stroke="#929B96" fontSize={12} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                    <Bar dataKey="count" name="Transactions" radius={[4, 4, 0, 0]}>
                      {paymentAnalytics.byStatus.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={PAYMENT_STATUS_COLORS[entry.status] ?? '#65A8FF'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          {/* E. Property Verification */}
          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Property Verification</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Approved, pending verification, and rejected property records
              </p>
            </div>
            {propertiesQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : !propAnalytics || propAnalytics.byVerificationStatus.length === 0 ? (
              <EmptyState
                title="No verification data"
                description="Property verification states appear once properties are submitted."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Property verification chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={propAnalytics.byVerificationStatus} layout="vertical">
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                    <XAxis type="number" stroke="#929B96" fontSize={12} />
                    <YAxis
                      dataKey="status"
                      type="category"
                      stroke="#929B96"
                      fontSize={12}
                      width={92}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                    <Bar dataKey="count" name="Properties" radius={[0, 4, 4, 0]}>
                      {propAnalytics.byVerificationStatus.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={VERIFICATION_COLORS[entry.status] ?? '#65A8FF'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>
        </div>

        {/* F. Outstanding Dues & Ageing + G. Tax Assessment Analysis */}
        <div className="grid gap-6 lg:grid-cols-2">
          <PremiumCard className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="type-h4 text-[var(--color-text-primary)]">
                  Outstanding Dues &amp; Ageing
                </h2>
                <p className="type-caption text-[var(--color-text-muted)]">
                  Configurable ageing brackets across unpaid &amp; overdue assessments
                </p>
              </div>
              {outstandingAnalytics && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1.5 text-right">
                  <p className="text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                    Properties with Dues
                  </p>
                  <p className="font-mono text-sm font-semibold text-[var(--color-warning)]">
                    {formatInteger(outstandingAnalytics.propertiesWithDuesCount)}
                  </p>
                </div>
              )}
            </div>

            {outstandingQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : outstandingQuery.isError ? (
              <ErrorState
                title="Outstanding dues analysis failed"
                description="Unable to load ageing metrics."
                onRetry={() => void outstandingQuery.refetch()}
              />
            ) : !outstandingAnalytics || outstandingAnalytics.assessmentsWithDuesCount === 0 ? (
              <EmptyState
                title="No outstanding dues"
                description="All assessments in the selected scope are settled."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Outstanding dues ageing chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={outstandingAnalytics.ageingBuckets}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" stroke="#929B96" fontSize={11} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                    <Bar
                      dataKey="amount"
                      name="Outstanding (INR)"
                      fill="#F5B942"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="type-h4 text-[var(--color-text-primary)]">
                  Tax Assessment Analysis
                </h2>
                <p className="type-caption text-[var(--color-text-muted)]">
                  Assessment volume, average liability, and monthly issuance trends
                </p>
              </div>
              {assessmentAnalytics && (
                <div className="flex gap-3">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1.5 text-right">
                    <p className="text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                      Assessments
                    </p>
                    <p className="font-mono text-sm font-semibold text-[var(--color-text-primary)]">
                      {formatInteger(assessmentAnalytics.totalAssessments)}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1.5 text-right">
                    <p className="text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                      Avg Amount
                    </p>
                    <p className="font-mono text-sm font-semibold text-[var(--color-emerald-primary)]">
                      {formatCurrencyExact(assessmentAnalytics.averageAssessmentAmount)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {assessmentsQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : assessmentsQuery.isError ? (
              <ErrorState
                title="Assessment analysis failed"
                description="Unable to load assessment statistics."
                onRetry={() => void assessmentsQuery.refetch()}
              />
            ) : !assessmentAnalytics ||
              (assessmentAnalytics.trend.length === 0 &&
                assessmentAnalytics.byStatus.length === 0) ? (
              <EmptyState
                title="No tax assessments found"
                description="Assessments matching the selected filters will appear here."
              />
            ) : (
              <div className="h-72 w-full" aria-label="Tax assessment trend chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={
                      assessmentAnalytics.trend.length > 0
                        ? assessmentAnalytics.trend
                        : assessmentAnalytics.byStatus.map((s) => ({
                            period: s.status,
                            assessedAmount: s.amount,
                            count: s.count,
                          }))
                    }
                  >
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="period" stroke="#929B96" fontSize={12} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#929B96' }} />
                    <Area
                      type="monotone"
                      dataKey="assessedAmount"
                      name="Assessed Tax (INR)"
                      stroke="#00A86B"
                      fill="rgba(0, 168, 107, 0.25)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>
        </div>
      </div>
    </AdminLayout>
  );
}
