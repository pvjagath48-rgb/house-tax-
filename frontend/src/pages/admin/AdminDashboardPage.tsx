import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  IndianRupee,
  LineChart,
  MapPin,
  Percent,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getMotionProps, slideUpVariants } from '../../animations/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton } from '../../components/ui/Button';
import { PremiumCard, StatCard } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { formatCurrency, formatInteger } from '../../utils/formatters';

const CHART_COLORS = ['#00E58A', '#00A86B', '#65A8FF', '#F5B942', '#929B96'];
const STATUS_COLORS: Record<string, string> = {
  approved: '#00D68F',
  pending: '#F5B942',
  rejected: '#FF5C5C',
};

export function AdminDashboardPage() {
  const reducedMotion = useReducedMotion();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const dateFilter = {
    from: fromDate || undefined,
    to: toDate || undefined,
  };

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview', dateFilter],
    queryFn: ({ signal }) => adminService.getOverview(dateFilter, signal),
  });

  const collectionsQuery = useQuery({
    queryKey: ['admin', 'collections', dateFilter],
    queryFn: ({ signal }) => adminService.getCollections(dateFilter, signal),
  });

  const propDistQuery = useQuery({
    queryKey: ['admin', 'property-distribution', dateFilter],
    queryFn: ({ signal }) => adminService.getPropertyDistribution(dateFilter, signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['admin', 'ward-breakdown', dateFilter],
    queryFn: ({ signal }) => adminService.getWardBreakdown(dateFilter, signal),
  });

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'recent-payments'],
    queryFn: ({ signal }) => adminService.listPayments({ page: 1, limit: 5 }, signal),
  });

  const pendingPropsQuery = useQuery({
    queryKey: ['admin', 'pending-properties'],
    queryFn: ({ signal }) =>
      adminService.listProperties({ page: 1, limit: 5, verificationStatus: 'pending' }, signal),
  });

  const defaultersQuery = useQuery({
    queryKey: ['admin', 'overdue-preview'],
    queryFn: ({ signal }) => adminService.listDefaulters({ page: 1, limit: 5 }, signal),
  });

  const activityQuery = useQuery({
    queryKey: ['admin', 'recent-activity'],
    queryFn: ({ signal }) => adminService.getActivityLogs({ page: 1, limit: 6 }, signal),
  });

  const overview = overviewQuery.data;
  const collections = collectionsQuery.data ?? [];
  const propDist = propDistQuery.data;
  const wards = wardsQuery.data ?? [];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Overview' }]}
    >
      <div className="space-y-8">
        <motion.section
          {...getMotionProps(reducedMotion, slideUpVariants)}
          className="relative overflow-hidden rounded-[var(--radius-xl)] border border-white/12 bg-gradient-to-br from-[#0e1713]/95 via-[#090f0c]/90 to-[#060908]/95 p-6 shadow-[var(--shadow-elevated)] backdrop-blur-xl sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-12 h-56 w-56 rounded-full bg-[var(--color-lime)]/8 blur-[90px]"
          />
          <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="type-caption font-mono font-semibold tracking-[0.2em] text-[var(--color-lime)] uppercase">
                Municipal Command Center
              </p>
              <h1 className="type-h1 mt-1.5 text-[var(--color-text-primary)]">
                Municipal Revenue &amp; Compliance Overview
              </h1>
              <p className="type-body-sm mt-1.5 max-w-2xl text-[var(--color-text-secondary)]">
                Live database telemetry across citizen registrations, property verifications, tax
                assessments, and verified gateway settlements.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="w-40">
                <Input
                  label="From"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="w-40">
                <Input
                  label="To"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              {(fromDate || toDate) && (
                <OutlineButton
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                >
                  Reset
                </OutlineButton>
              )}
            </div>
          </div>

          {/* 6-Pillar Governance Quick-Command Strip */}
          <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {
                label: 'Citizens',
                meta: `${formatInteger(overview?.totalCitizens ?? 0)} Accounts`,
                to: '/admin/citizens',
                icon: Users,
              },
              {
                label: 'Approvals',
                meta: `${formatInteger(overview?.pendingPropertyApprovals ?? 0)} Pending`,
                to: '/admin/verification',
                icon: ClipboardCheck,
              },
              {
                label: 'Assessments',
                meta: formatCurrency(overview?.totalAssessedTax ?? 0),
                to: '/admin/assessments',
                icon: FileText,
              },
              {
                label: 'Collections',
                meta: `${(overview?.collectionPercentage ?? 0).toFixed(1)}% Rate`,
                to: '/admin/analytics',
                icon: LineChart,
              },
              {
                label: 'Reports',
                meta: '13 Export Types',
                to: '/admin/reports',
                icon: BarChart3,
              },
              {
                label: 'Wards',
                meta: `${wards.length} Active Wards`,
                to: '/admin/wards',
                icon: MapPin,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className="group rounded-[var(--radius-md)] border border-white/10 bg-[#070c0a]/80 px-3.5 py-2.5 transition-colors hover:border-[var(--color-lime)]/45"
                >
                  <div className="flex items-center justify-between text-[10px] tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
                    <span>{item.label}</span>
                    <Icon
                      className="h-3.5 w-3.5 text-[var(--color-emerald-primary)] group-hover:text-[var(--color-lime)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 truncate font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                    {item.meta}
                  </p>
                </Link>
              );
            })}
          </div>
        </motion.section>

        {overviewQuery.isError && (
          <ErrorState
            title="Unable to load executive metrics"
            description="Verify backend connectivity and administrator privileges."
            onRetry={() => void overviewQuery.refetch()}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {overviewQuery.isLoading ? (
            Array.from({ length: 8 }).map((_, idx) => (
              <PremiumCard key={idx}>
                <SkeletonLoader lines={3} />
              </PremiumCard>
            ))
          ) : (
            <>
              <StatCard
                label="Total Citizens"
                value={formatInteger(overview?.totalCitizens ?? 0)}
                helper="Registered municipal taxpayer accounts"
                icon={<Users className="h-4 w-4" aria-hidden="true" />}
              />
              <StatCard
                label="Total Properties"
                value={formatInteger(overview?.totalProperties ?? 0)}
                helper="Active non-archived property records"
                icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
              />
              <StatCard
                label="Approved Properties"
                value={formatInteger(overview?.approvedProperties ?? 0)}
                helper="Eligible for annual tax assessment"
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                trend={{ text: 'Verified', tone: 'positive' }}
              />
              <StatCard
                label="Pending Verification"
                value={formatInteger(overview?.pendingPropertyApprovals ?? 0)}
                helper="Awaiting municipal review"
                icon={<Clock className="h-4 w-4" aria-hidden="true" />}
                trend={
                  (overview?.pendingPropertyApprovals ?? 0) > 0
                    ? { text: 'Action needed', tone: 'warning' }
                    : { text: 'Clear', tone: 'positive' }
                }
              />
              <StatCard
                label="Total Assessed Tax"
                value={formatCurrency(overview?.totalAssessedTax ?? 0)}
                helper="Gross tax levied across non-cancelled assessments"
                icon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
              />
              <StatCard
                label="Total Collections"
                value={formatCurrency(overview?.totalSuccessfulCollections ?? 0)}
                helper="Verified and settled tax receipts"
                icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                trend={{ text: 'Verified', tone: 'positive' }}
              />
              <StatCard
                label="Outstanding Tax"
                value={formatCurrency(overview?.outstandingTax ?? 0)}
                helper="Unpaid + partially paid assessment balance"
                icon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
              />
              <StatCard
                label="Collection Efficiency"
                value={`${(overview?.collectionPercentage ?? 0).toFixed(1)}%`}
                helper="Collections ÷ Total Assessed Tax (backend)"
                icon={<Percent className="h-4 w-4" aria-hidden="true" />}
              />
            </>
          )}
        </div>

        {/* Charts Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Monthly Collection Trend</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Verified tax settlements aggregated by calendar month
              </p>
            </div>
            {collectionsQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : collections.length === 0 ? (
              <EmptyState
                title="No verified collections yet"
                description="Monthly revenue points appear automatically once payments settle."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={collections}>
                    <defs>
                      <linearGradient id="emeraldFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00E58A" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#00E58A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="month" stroke="#929B96" fontSize={12} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101714',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#F5F7F5',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalCollected"
                      name="Collected (INR)"
                      stroke="#00E58A"
                      strokeWidth={2}
                      fill="url(#emeraldFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">Ward-wise Collection</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Collected vs. outstanding dues across municipal wards
              </p>
            </div>
            {wardsQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : wards.length === 0 ? (
              <EmptyState
                title="No ward analytics available"
                description="Add municipal wards to track ward-level revenue."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wards}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="wardCode" stroke="#929B96" fontSize={12} />
                    <YAxis stroke="#929B96" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101714',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#F5F7F5',
                      }}
                    />
                    <Bar
                      dataKey="totalCollected"
                      name="Collected"
                      fill="#00E58A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="outstandingDues"
                      name="Outstanding"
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
                Portfolio breakdown across property categories
              </p>
            </div>
            {propDistQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : !propDist || propDist.byPropertyType.length === 0 ? (
              <EmptyState
                title="No properties registered"
                description="Category proportions populate when properties are submitted."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={propDist.byPropertyType}
                      dataKey="count"
                      nameKey="propertyType"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {propDist.byPropertyType.map((entry, idx) => (
                        <Cell
                          key={entry.propertyType}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101714',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#F5F7F5',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">
                Property Verification Status
              </h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Approved, pending, and rejected submissions across municipality
              </p>
            </div>
            {propDistQuery.isLoading ? (
              <SkeletonLoader lines={5} />
            ) : !propDist || propDist.byVerificationStatus.length === 0 ? (
              <EmptyState
                title="No verification records"
                description="Submission states appear as citizens register properties."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={propDist.byVerificationStatus} layout="vertical">
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                    <XAxis type="number" stroke="#929B96" fontSize={12} />
                    <YAxis
                      dataKey="status"
                      type="category"
                      stroke="#929B96"
                      fontSize={12}
                      width={88}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101714',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#F5F7F5',
                      }}
                    />
                    <Bar dataKey="count" name="Properties" radius={[0, 4, 4, 0]}>
                      {propDist.byVerificationStatus.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#65A8FF'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </PremiumCard>
        </div>

        {/* Operational Feeds */}
        <div className="grid gap-6 xl:grid-cols-2">
          <PremiumCard className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-h4 text-[var(--color-text-primary)]">
                Pending Verification Queue
              </h2>
              <Link
                to="/admin/verification"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
              >
                Open Centre <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {pendingPropsQuery.isLoading ? (
              <SkeletonLoader lines={4} />
            ) : (pendingPropsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="Verification queue is clear"
                description="All submitted properties have been reviewed."
              />
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {(pendingPropsQuery.data?.data ?? []).map((prop) => (
                  <div key={prop.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {prop.property_number}
                      </p>
                      <p className="truncate text-xs text-[var(--color-text-muted)]">
                        {prop.address_line}, {prop.city}
                      </p>
                    </div>
                    <Link
                      to={`/admin/properties/${prop.id}`}
                      className="shrink-0 text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
                    >
                      Inspect
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-h4 text-[var(--color-text-primary)]">Recent Payments</h2>
              <Link
                to="/admin/payments"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
              >
                All Transactions <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {paymentsQuery.isLoading ? (
              <SkeletonLoader lines={4} />
            ) : (paymentsQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No payments recorded"
                description="Citizen transactions will populate this feed."
              />
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {(paymentsQuery.data?.data ?? []).map((pay) => (
                  <div key={pay.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {pay.citizen_name} · {pay.property_number}
                      </p>
                      <p className="truncate text-xs text-[var(--color-text-muted)]">
                        {pay.gateway_order_id} · {formatCurrency(Number(pay.amount))}
                      </p>
                    </div>
                    <StatusBadge status={pay.status} />
                  </div>
                ))}
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-h4 text-[var(--color-text-primary)]">Overdue Assessments</h2>
              <Link
                to="/admin/defaulters"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
              >
                Defaulter Desk <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {defaultersQuery.isLoading ? (
              <SkeletonLoader lines={4} />
            ) : (defaultersQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No overdue defaulters"
                description="All outstanding assessments are currently within due dates."
              />
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {(defaultersQuery.data?.data ?? []).map((def) => (
                  <div
                    key={def.assessment_id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {def.citizen_name} · {def.property_number}
                      </p>
                      <p className="truncate text-xs text-[var(--color-text-muted)]">
                        FY {def.financial_year} · {def.overdue_days} days overdue
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold text-[var(--color-error)]">
                      {formatCurrency(def.outstanding_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </PremiumCard>

          <PremiumCard className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-h4 text-[var(--color-text-primary)]">Recent Admin Activity</h2>
              <Link
                to="/admin/activity-logs"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
              >
                Full Audit Log <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {activityQuery.isLoading ? (
              <SkeletonLoader lines={4} />
            ) : (activityQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No administrative actions logged"
                description="Audit trail entries record every governance action."
              />
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {(activityQuery.data?.data ?? []).map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Activity className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-emerald-primary)]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                          {log.action}
                        </p>
                        <p className="truncate text-xs text-[var(--color-text-muted)]">
                          {log.actor_name ?? 'Admin'} · {log.entity_type}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-[var(--color-text-muted)]">
                      {new Date(log.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </PremiumCard>
        </div>
      </div>
    </AdminLayout>
  );
}
