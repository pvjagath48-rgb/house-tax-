import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, CheckCircle2, CreditCard, IndianRupee, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard, StatCard } from '../../components/ui/Card';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { DataTable } from '../../components/ui/DataTable';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import { formatCurrency, formatInteger } from '../../utils/formatters';

export function AdminCitizenDetailPage() {
  const { id = '' } = useParams();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['admin', 'citizen', id],
    queryFn: ({ signal }) => adminService.getCitizen(id, signal),
    enabled: Boolean(id),
  });

  const statusMutation = useMutation({
    mutationFn: (nextActive: boolean) => adminService.toggleCitizenStatus(id, nextActive),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'citizen', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'citizens'] });
      notify({
        tone: 'success',
        title: updated.is_active ? 'Account Reactivated' : 'Account Deactivated',
        description: `${updated.full_name} is now ${updated.is_active ? 'active' : 'inactive'}.`,
      });
      setConfirmOpen(false);
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Status update failed',
        description: err instanceof ApiError ? err.message : 'Unable to change citizen status.',
      });
    },
  });

  const data = detailQuery.data;
  const citizen = data?.citizen;
  const properties = data?.properties ?? [];
  const assessments = data?.assessments ?? [];
  const payments = data?.payments ?? [];

  const approvedCount = properties.filter((p) => p.verification_status === 'approved').length;
  const pendingCount = properties.filter((p) => p.verification_status === 'pending').length;
  const activeAssessments = assessments.filter((a) => a.status !== 'cancelled');
  const totalAssessed = activeAssessments.reduce((sum, a) => sum + Number(a.total_payable), 0);
  const totalPaid = payments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const outstandingAmount = activeAssessments.reduce(
    (sum, a) => sum + Number(a.outstanding_amount),
    0,
  );

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Citizens', to: '/admin/citizens' },
        { label: citizen?.full_name ?? 'Citizen Detail' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/admin/citizens">
            <OutlineButton size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Citizens
            </OutlineButton>
          </Link>

          {citizen && (
            <PrimaryButton
              onClick={() => setConfirmOpen(true)}
              className={
                citizen.is_active
                  ? 'bg-[var(--color-error)] text-white hover:bg-[#ff7070] hover:shadow-none'
                  : undefined
              }
            >
              {citizen.is_active ? (
                <>
                  <UserX className="h-4 w-4" aria-hidden="true" />
                  Deactivate Account
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Reactivate Account
                </>
              )}
            </PrimaryButton>
          )}
        </div>

        {detailQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : detailQuery.isError || !citizen ? (
          <ErrorState
            title="Citizen record unavailable"
            description="Could not retrieve this citizen profile."
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            <PremiumCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="type-h2 text-[var(--color-text-primary)]">{citizen.full_name}</h1>
                  <StatusBadge status={citizen.is_active ? 'active' : 'inactive'} />
                </div>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {citizen.email} · {citizen.phone ?? 'No phone on file'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Address: {citizen.address ?? 'Not supplied'} · Registered{' '}
                  {new Date(citizen.created_at).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="type-caption text-[var(--color-text-muted)] uppercase">
                  Outstanding Dues
                </p>
                <p className="type-h3 font-mono text-[var(--color-emerald-primary)]">
                  {formatCurrency(outstandingAmount)}
                </p>
              </div>
            </PremiumCard>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                label="Registered Properties"
                value={formatInteger(properties.length)}
                icon={<Building2 className="h-4 w-4" />}
              />
              <StatCard
                label="Approved"
                value={formatInteger(approvedCount)}
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Pending"
                value={formatInteger(pendingCount)}
                icon={<Building2 className="h-4 w-4" />}
              />
              <StatCard
                label="Total Assessed Tax"
                value={formatCurrency(totalAssessed)}
                icon={<IndianRupee className="h-4 w-4" />}
              />
              <StatCard
                label="Successful Payments"
                value={formatCurrency(totalPaid)}
                icon={<CreditCard className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-4">
              <h2 className="type-h3 text-[var(--color-text-primary)]">Registered Properties</h2>
              {properties.length === 0 ? (
                <EmptyState
                  title="No properties registered"
                  description="This citizen has not submitted any property records."
                />
              ) : (
                <DataTable
                  data={properties}
                  getRowKey={(r) => r.id}
                  columns={[
                    {
                      key: 'property_number',
                      header: 'Property #',
                      render: (r) => (
                        <Link
                          to={`/admin/properties/${r.id}`}
                          className="font-mono text-sm font-medium text-[var(--color-emerald-primary)] hover:underline"
                        >
                          {r.property_number}
                        </Link>
                      ),
                    },
                    {
                      key: 'address',
                      header: 'Address',
                      render: (r) => (
                        <span className="text-sm text-[var(--color-text-secondary)]">
                          {r.address_line}, {r.city}
                        </span>
                      ),
                    },
                    {
                      key: 'type',
                      header: 'Type',
                      render: (r) => (
                        <span className="text-xs capitalize text-[var(--color-text-secondary)]">
                          {r.property_type.replace('_', ' ')}
                        </span>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Verification',
                      render: (r) => <StatusBadge status={r.verification_status} />,
                    },
                  ]}
                />
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="type-h3 text-[var(--color-text-primary)]">Assessment History</h2>
                <DataTable
                  data={assessments}
                  getRowKey={(r) => r.id}
                  emptyTitle="No assessments issued"
                  emptyDescription="Tax assessments generated for this citizen will appear here."
                  columns={[
                    {
                      key: 'number',
                      header: 'Assessment #',
                      render: (r) => (
                        <span className="font-mono text-xs">{r.assessment_number}</span>
                      ),
                    },
                    {
                      key: 'fy',
                      header: 'FY',
                      render: (r) => <span className="text-xs">{r.financial_year}</span>,
                    },
                    {
                      key: 'payable',
                      header: 'Payable',
                      render: (r) => (
                        <span className="font-mono text-xs">
                          {formatCurrency(Number(r.total_payable))}
                        </span>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (r) => <StatusBadge status={r.status} />,
                    },
                  ]}
                />
              </div>

              <div className="space-y-3">
                <h2 className="type-h3 text-[var(--color-text-primary)]">Payment History</h2>
                <DataTable
                  data={payments}
                  getRowKey={(r) => r.id}
                  emptyTitle="No payment transactions"
                  emptyDescription="Verified or attempted transactions will display here."
                  columns={[
                    {
                      key: 'ref',
                      header: 'Order / Ref',
                      render: (r) => (
                        <span className="font-mono text-xs">{r.gateway_order_id}</span>
                      ),
                    },
                    {
                      key: 'amount',
                      header: 'Amount',
                      render: (r) => (
                        <span className="font-mono text-xs">
                          {formatCurrency(Number(r.amount))}
                        </span>
                      ),
                    },
                    {
                      key: 'provider',
                      header: 'Mode',
                      render: (r) => (
                        <span className="text-xs capitalize text-[var(--color-text-secondary)]">
                          {r.provider}
                        </span>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (r) => <StatusBadge status={r.status} />,
                    },
                  ]}
                />
              </div>
            </div>

            <ConfirmationDialog
              open={confirmOpen}
              onClose={() => setConfirmOpen(false)}
              onConfirm={() => statusMutation.mutate(!citizen.is_active)}
              loading={statusMutation.isPending}
              destructive={citizen.is_active}
              title={
                citizen.is_active ? 'Deactivate Citizen Account?' : 'Reactivate Citizen Account?'
              }
              description={
                citizen.is_active
                  ? `Deactivating ${citizen.full_name} records the administrative change in audit logs.`
                  : `Reactivating ${citizen.full_name} restores normal portal permissions.`
              }
              confirmLabel={citizen.is_active ? 'Deactivate' : 'Reactivate'}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
