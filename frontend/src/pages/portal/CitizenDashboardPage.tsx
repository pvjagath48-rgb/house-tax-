import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  IndianRupee,
  PlusCircle,
  Receipt,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getMotionProps, slideUpVariants } from '../../animations/motion';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard, StatCard } from '../../components/ui/Card';
import { useAuth } from '../../hooks/useAuth';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { assessmentService } from '../../services/assessment.service';
import { notificationService } from '../../services/notification.service';
import { paymentService } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { receiptService } from '../../services/receipt.service';
import { formatCurrency } from '../../utils/formatters';

export function CitizenDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const propertiesQuery = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: ({ signal }) => propertyService.list(1, 50, signal),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: ({ signal }) => assessmentService.list(1, 50, signal),
  });

  const paymentsQuery = useQuery({
    queryKey: ['citizen-payments'],
    queryFn: ({ signal }) => paymentService.list(1, 20, signal),
  });

  const receiptsQuery = useQuery({
    queryKey: ['citizen-receipts', 'recent'],
    queryFn: ({ signal }) => receiptService.list(1, 6, signal),
  });

  const notificationsQuery = useQuery({
    queryKey: ['citizen-notifications', 'recent'],
    queryFn: ({ signal }) => notificationService.list(1, 10, signal),
  });

  const properties = propertiesQuery.data?.items ?? [];
  const assessments = assessmentsQuery.data?.items ?? [];
  const payments = paymentsQuery.data?.items ?? [];
  const receipts = receiptsQuery.data?.items ?? [];
  const notifications = notificationsQuery.data?.items ?? [];

  const isLoading =
    propertiesQuery.isLoading || assessmentsQuery.isLoading || paymentsQuery.isLoading;
  const hasError = propertiesQuery.isError || assessmentsQuery.isError || paymentsQuery.isError;

  const approvedCount = properties.filter((p) => p.verification_status === 'approved').length;
  const pendingCount = properties.filter((p) => p.verification_status === 'pending').length;

  const activeAssessments = assessments.filter((a) => a.status !== 'cancelled');
  const totalAssessed = activeAssessments.reduce((sum, a) => sum + Number(a.total_payable), 0);
  const totalPaid = activeAssessments.reduce((sum, a) => sum + Number(a.amount_paid), 0);
  const totalOutstanding = activeAssessments.reduce(
    (sum, a) => sum + Number(a.outstanding_amount),
    0,
  );

  const upcomingDues = activeAssessments
    .filter((a) => Number(a.outstanding_amount) > 0)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const nextDueDate = upcomingDues[0]?.due_date ?? null;

  const propertyMap = new Map(properties.map((p) => [p.id, p]));
  const assessmentMap = new Map(assessments.map((a) => [a.id, a]));

  const chartData = activeAssessments.slice(0, 6).map((a) => ({
    year: a.financial_year,
    assessed: Number(a.total_payable),
    paid: Number(a.amount_paid),
  }));

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal' }, { label: 'Overview' }]}
      headerActions={
        <PrimaryButton
          size="sm"
          leftIcon={<PlusCircle className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate('/properties/register')}
        >
          Register Property
        </PrimaryButton>
      }
    >
      <div className="space-y-8">
        {/* Architectural Glass Welcome Banner */}
        <motion.section
          {...getMotionProps(reducedMotion, slideUpVariants)}
          className="relative overflow-hidden rounded-[var(--radius-xl)] border border-white/12 bg-gradient-to-br from-[#0d1612]/95 via-[#09100d]/90 to-[#060908]/95 p-6 shadow-[var(--shadow-elevated)] backdrop-blur-xl sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-12 h-56 w-56 rounded-full bg-[var(--color-lime)]/10 blur-[90px]"
          />
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="type-caption font-mono font-semibold tracking-[0.2em] text-[var(--color-lime)] uppercase">
                Citizen Dashboard · Personal Property Ledger
              </p>
              <h1 className="type-h1 mt-2 text-[var(--color-text-primary)]">
                Welcome back, {user?.full_name ?? 'Citizen'}
              </h1>
              <p className="type-body mt-2 max-w-2xl text-[var(--color-text-secondary)]">
                Your property overview, server-calculated assessments, outstanding dues, digital
                receipts, and municipal notifications in one workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <OutlineButton size="sm" onClick={() => navigate('/assessments')}>
                View Assessments
              </OutlineButton>
              <PrimaryButton size="sm" onClick={() => navigate('/payments')}>
                Pay Outstanding Tax
              </PrimaryButton>
            </div>
          </div>

          <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Properties', value: `${properties.length} Active`, to: '/properties', icon: Building2 },
              { label: 'Assessments', value: `${assessments.length} Issued`, to: '/assessments', icon: FileCheck2 },
              { label: 'Dues', value: formatCurrency(totalOutstanding), to: '/payments', icon: IndianRupee },
              { label: 'Payments', value: `${payments.length} Recorded`, to: '/payments/history', icon: CreditCard },
              { label: 'Receipts', value: `${receipts.length} Official`, to: '/receipts', icon: Receipt },
              { label: 'Alerts', value: `${notifications.length} Notices`, to: '/notifications', icon: Bell },
            ].map((pill) => {
              const Icon = pill.icon;
              return (
                <Link
                  key={pill.label}
                  to={pill.to}
                  className="group rounded-[var(--radius-md)] border border-white/10 bg-[#070c0a]/80 px-3.5 py-2.5 transition-colors hover:border-[var(--color-lime)]/45"
                >
                  <div className="flex items-center justify-between text-[10px] tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
                    <span>{pill.label}</span>
                    <Icon className="h-3.5 w-3.5 text-[var(--color-emerald-primary)] group-hover:text-[var(--color-lime)]" aria-hidden="true" />
                  </div>
                  <p className="mt-1 truncate font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                    {pill.value}
                  </p>
                </Link>
              );
            })}
          </div>
        </motion.section>

        {hasError ? (
          <ErrorState
            title="Unable to load dashboard telemetry"
            description="Could not retrieve your property or assessment records from the server."
            onRetry={() => {
              void propertiesQuery.refetch();
              void assessmentsQuery.refetch();
              void paymentsQuery.refetch();
              void receiptsQuery.refetch();
            }}
          />
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <PremiumCard key={idx} interactive={false}>
                    <SkeletonLoader lines={3} />
                  </PremiumCard>
                ))
              ) : (
                <>
                  <StatCard
                    label="Total Properties"
                    value={String(properties.length)}
                    helper="Active records registered under your account"
                    icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
                  />
                  <StatCard
                    label="Approved Properties"
                    value={String(approvedCount)}
                    helper="Verified and eligible for tax assessments"
                    icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                    trend={{ text: 'Verified', tone: 'positive' }}
                  />
                  <StatCard
                    label="Pending Verification"
                    value={String(pendingCount)}
                    helper="Awaiting municipal administrator review"
                    icon={<Clock className="h-4 w-4" aria-hidden="true" />}
                    trend={{
                      text: pendingCount > 0 ? 'In Review' : 'Clear',
                      tone: pendingCount > 0 ? 'warning' : 'neutral',
                    }}
                  />
                  <StatCard
                    label="Outstanding Tax"
                    value={formatCurrency(totalOutstanding)}
                    helper={nextDueDate ? `Next due date: ${nextDueDate}` : 'No pending dues'}
                    icon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
                    trend={{
                      text: totalOutstanding > 0 ? 'Action Required' : 'Settled',
                      tone: totalOutstanding > 0 ? 'warning' : 'positive',
                    }}
                  />
                </>
              )}
            </div>

            {/* A. Tax Overview + Chart & Upcoming Dues */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <PremiumCard interactive={false} className="space-y-6 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="type-h3 text-[var(--color-text-primary)]">Tax Overview</h2>
                    <p className="type-body-sm text-[var(--color-text-secondary)]">
                      Server-calculated assessment balances across financial years.
                    </p>
                  </div>
                  <Link
                    to="/assessments"
                    className="type-body-sm inline-flex items-center gap-1 font-medium text-[var(--color-emerald-primary)] hover:underline"
                  >
                    All Bills <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5">
                    <span className="type-caption text-[var(--color-text-muted)] uppercase">
                      Assessed
                    </span>
                    <p className="type-h4 mt-1 text-[var(--color-text-primary)]">
                      {formatCurrency(totalAssessed)}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5">
                    <span className="type-caption text-[var(--color-text-muted)] uppercase">
                      Paid
                    </span>
                    <p className="type-h4 mt-1 text-[var(--color-emerald-primary)]">
                      {formatCurrency(totalPaid)}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5">
                    <span className="type-caption text-[var(--color-text-muted)] uppercase">
                      Outstanding
                    </span>
                    <p className="type-h4 mt-1 text-[var(--color-warning)]">
                      {formatCurrency(totalOutstanding)}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5">
                    <span className="type-caption text-[var(--color-text-muted)] uppercase">
                      Next Due
                    </span>
                    <p className="type-body-sm mt-2 font-semibold text-[var(--color-text-primary)]">
                      {nextDueDate ?? 'No dues'}
                    </p>
                  </div>
                </div>

                {chartData.length > 0 ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <XAxis dataKey="year" stroke="#929B96" fontSize={12} />
                        <YAxis stroke="#929B96" fontSize={12} />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: '#151D19',
                            borderColor: 'rgba(255,255,255,0.12)',
                            borderRadius: '8px',
                            color: '#F5F7F5',
                          }}
                        />
                        <Bar
                          dataKey="assessed"
                          name="Assessed"
                          fill="#65A8FF"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar dataKey="paid" name="Paid" fill="#00E58A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState
                    title="No Tax Assessments Yet"
                    description="Assessments appear here once your registered property is approved and billed."
                    className="py-8"
                  />
                )}
              </PremiumCard>

              {/* Upcoming Dues */}
              <PremiumCard interactive={false} className="space-y-4 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="type-h3 text-[var(--color-text-primary)]">Upcoming Dues</h2>
                  <Link
                    to="/payments"
                    className="type-body-sm font-medium text-[var(--color-emerald-primary)] hover:underline"
                  >
                    Pay Portal
                  </Link>
                </div>

                {upcomingDues.length === 0 ? (
                  <EmptyState
                    title="All Taxes Up To Date"
                    description="You currently have no unpaid or overdue property tax assessments."
                    className="py-8"
                  />
                ) : (
                  <div className="space-y-3">
                    {upcomingDues.slice(0, 4).map((item) => {
                      const prop = propertyMap.get(item.property_id);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4"
                        >
                          <div className="min-w-0">
                            <p className="type-label truncate text-[var(--color-text-primary)]">
                              {prop?.property_number ?? item.assessment_number} · FY{' '}
                              {item.financial_year}
                            </p>
                            <p className="text-xs text-[var(--color-text-secondary)]">
                              Due {item.due_date}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-semibold text-[var(--color-emerald-primary)]">
                              {formatCurrency(Number(item.outstanding_amount))}
                            </span>
                            <PrimaryButton
                              size="sm"
                              onClick={() => navigate(`/payments?assessmentId=${item.id}`)}
                            >
                              Pay
                            </PrimaryButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </PremiumCard>
            </div>

            {/* B. Property Overview + C. Recent Payments + D. Digital Receipts + E. Notifications */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
              <PremiumCard interactive={false} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="type-h4 text-[var(--color-text-primary)]">Property Overview</h2>
                  <Link
                    to="/properties"
                    className="type-body-sm text-[var(--color-emerald-primary)] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {properties.length === 0 ? (
                  <EmptyState
                    title="No Properties Registered"
                    description="Register your residential or commercial property to begin."
                    action={
                      <PrimaryButton size="sm" onClick={() => navigate('/properties/register')}>
                        Register Property
                      </PrimaryButton>
                    }
                    className="py-6"
                  />
                ) : (
                  <div className="space-y-3">
                    {properties.slice(0, 4).map((prop) => (
                      <Link
                        key={prop.id}
                        to={`/properties/${prop.id}`}
                        className="block rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5 transition-colors hover:border-[var(--color-emerald-border)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[var(--color-emerald-primary)]">
                            {prop.property_number}
                          </span>
                          <StatusBadge status={prop.verification_status} />
                        </div>
                        <p className="type-body-sm mt-1.5 truncate font-medium text-[var(--color-text-primary)]">
                          {prop.property_name || prop.address_line}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)] capitalize">
                          {prop.property_type.replace('_', ' ')} · {prop.city}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </PremiumCard>

              <PremiumCard interactive={false} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="type-h4 text-[var(--color-text-primary)]">Recent Payments</h2>
                  <Link
                    to="/payments/history"
                    className="type-body-sm text-[var(--color-emerald-primary)] hover:underline"
                  >
                    History
                  </Link>
                </div>

                {payments.length === 0 ? (
                  <EmptyState
                    title="No Payments Recorded"
                    description="Completed online and simulated payments will appear here."
                    icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
                    className="py-6"
                  />
                ) : (
                  <div className="space-y-3">
                    {payments.slice(0, 4).map((pay) => {
                      const assess = assessmentMap.get(pay.assessment_id);
                      const prop = assess ? propertyMap.get(assess.property_id) : undefined;
                      return (
                        <div
                          key={pay.id}
                          className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs text-[var(--color-text-primary)]">
                              {pay.gateway_payment_id ?? pay.gateway_order_id}
                            </p>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              {prop?.property_number ?? 'Assessment'} ·{' '}
                              {new Date(pay.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="type-body-sm font-semibold text-[var(--color-text-primary)]">
                              {formatCurrency(Number(pay.amount))}
                            </p>
                            <StatusBadge status={pay.status} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </PremiumCard>

              <PremiumCard interactive={false} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="type-h4 text-[var(--color-text-primary)]">Digital Receipts</h2>
                  <Link
                    to="/receipts"
                    className="type-body-sm text-[var(--color-emerald-primary)] hover:underline"
                  >
                    Vault
                  </Link>
                </div>

                {receipts.length === 0 ? (
                  <EmptyState
                    title="No Receipts Yet"
                    description="Official PDF receipts appear here after verified payments."
                    icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
                    className="py-6"
                  />
                ) : (
                  <div className="space-y-3">
                    {receipts.slice(0, 4).map((rcpt) => (
                      <Link
                        key={rcpt.id}
                        to={`/receipts/${rcpt.id}`}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5 transition-colors hover:border-[var(--color-lime)]/45"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-semibold text-[var(--color-lime)]">
                            {rcpt.receipt_number}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            FY {rcpt.financial_year}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                          {formatCurrency(Number(rcpt.amount_paid))}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </PremiumCard>

              <PremiumCard interactive={false} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="type-h4 text-[var(--color-text-primary)]">Activity Timeline</h2>
                  <Link
                    to="/notifications"
                    className="type-body-sm text-[var(--color-emerald-primary)] hover:underline"
                  >
                    All Alerts
                  </Link>
                </div>

                {notifications.length === 0 ? (
                  <EmptyState
                    title="No Recent Activity"
                    description="Verification updates, billing notices, and receipt alerts appear here."
                    className="py-6"
                  />
                ) : (
                  <ol className="space-y-3 border-l border-[var(--color-border)] pl-4">
                    {notifications.slice(0, 5).map((item) => (
                      <li key={item.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-[var(--color-emerald-primary)]"
                        />
                        <p className="type-body-sm font-medium text-[var(--color-text-primary)]">
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)]">{item.message}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </PremiumCard>
            </div>
          </>
        )}
      </div>
    </CitizenLayout>
  );
}
