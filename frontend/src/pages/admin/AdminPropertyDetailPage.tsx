import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import { formatCurrency, formatInteger } from '../../utils/formatters';

export function AdminPropertyDetailPage() {
  const { id = '' } = useParams();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin', 'property', id],
    queryFn: ({ signal }) => adminService.getProperty(id, signal),
    enabled: Boolean(id),
  });

  const approveMutation = useMutation({
    mutationFn: () => adminService.approveProperty(id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'property', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      notify({
        tone: 'success',
        title: 'Property Approved',
        description: `${updated.property_number} is now verified and eligible for tax assessment.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Approval Failed',
        description: err instanceof ApiError ? err.message : 'Unable to approve property.',
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (reason: string) => adminService.rejectProperty(id, reason),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'property', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      notify({
        tone: 'warning',
        title: 'Property Rejected',
        description: `${updated.property_number} was rejected and the citizen has been notified.`,
      });
      setRejectModalOpen(false);
      setRejectReason('');
      setReasonError(null);
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Rejection Failed',
        description: err instanceof ApiError ? err.message : 'Unable to reject property.',
      });
    },
  });

  const handleRejectSubmit = () => {
    const trimmed = rejectReason.trim();
    if (trimmed.length < 10) {
      setReasonError('Provide a meaningful rejection reason (at least 10 characters).');
      return;
    }
    setReasonError(null);
    rejectMutation.mutate(trimmed);
  };

  const handleOpenDocument = async (docId: string) => {
    try {
      const signedUrl = await adminService.getDocumentSignedUrl(docId);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Document Access Error',
        description: err instanceof ApiError ? err.message : 'Unable to generate signed URL.',
      });
    }
  };

  const data = detailQuery.data;
  const property = data?.property;
  const documents = data?.documents ?? [];
  const owner = data?.owner ?? null;
  const ward = data?.ward ?? null;
  const assessments = data?.assessments ?? [];
  const verificationLogs = data?.verificationLogs ?? [];

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Properties', to: '/admin/properties' },
        { label: property?.property_number ?? 'Property Detail' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/admin/properties">
            <OutlineButton size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Properties
            </OutlineButton>
          </Link>

          {property && (
            <div className="flex flex-wrap items-center gap-2.5">
              {property.verification_status !== 'approved' && (
                <LoadingButton
                  loading={approveMutation.isPending}
                  onClick={() => approveMutation.mutate()}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve Property
                </LoadingButton>
              )}
              {property.verification_status !== 'rejected' && (
                <OutlineButton
                  onClick={() => setRejectModalOpen(true)}
                  className="border-[var(--color-error)]/40 text-[var(--color-error)] hover:bg-[var(--color-error)]/10"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Reject Property
                </OutlineButton>
              )}
            </div>
          )}
        </div>

        {detailQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : detailQuery.isError || !property ? (
          <ErrorState
            title="Property record not found"
            description="Could not retrieve this property record."
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {property.rejection_reason && (
              <Alert
                tone="error"
                title="Latest Rejection Reason"
                description={property.rejection_reason}
              />
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <PremiumCard className="space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="type-caption font-mono text-[var(--color-emerald-primary)] uppercase">
                      {property.property_number}
                    </p>
                    <h1 className="type-h2 mt-1 text-[var(--color-text-primary)]">
                      {property.address_line}
                    </h1>
                    <p className="text-sm text-[var(--color-text-secondary)]">
                      {property.city} — {property.postal_code}
                    </p>
                  </div>
                  <StatusBadge status={property.verification_status} />
                </div>

                <dl className="grid gap-4 border-t border-[var(--color-border)] pt-4 sm:grid-cols-3">
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Ward</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[var(--color-text-primary)]">
                      {ward ? `${ward.code} — ${ward.name}` : property.ward_id}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Category</dt>
                    <dd className="mt-0.5 text-sm capitalize text-[var(--color-text-primary)]">
                      {property.property_type.replace('_', ' ')} ·{' '}
                      {property.usage_category.replace('_', ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Floors / Built</dt>
                    <dd className="mt-0.5 text-sm text-[var(--color-text-primary)]">
                      {property.floors} floor(s) · {property.construction_year}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Built-up Area</dt>
                    <dd className="mt-0.5 font-mono text-sm text-[var(--color-text-primary)]">
                      {formatInteger(Number(property.built_up_area_sqft))} sq.ft
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Land Area</dt>
                    <dd className="mt-0.5 font-mono text-sm text-[var(--color-text-primary)]">
                      {formatInteger(Number(property.land_area_sqft))} sq.ft
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-[var(--color-text-muted)]">Submitted</dt>
                    <dd className="mt-0.5 text-sm text-[var(--color-text-primary)]">
                      {new Date(property.created_at).toLocaleDateString('en-IN')}
                    </dd>
                  </div>
                </dl>
              </PremiumCard>

              <PremiumCard className="space-y-3">
                <h2 className="type-h4 text-[var(--color-text-primary)]">Property Owner</h2>
                {owner ? (
                  <div className="space-y-2 text-sm">
                    <p className="font-medium text-[var(--color-text-primary)]">
                      {owner.full_name}
                    </p>
                    <p className="text-[var(--color-text-secondary)]">{owner.email}</p>
                    <p className="text-[var(--color-text-muted)]">
                      {owner.phone ?? 'No phone listed'}
                    </p>
                    <div className="pt-2">
                      <Link
                        to={`/admin/citizens/${owner.id}`}
                        className="text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
                      >
                        Inspect Citizen Profile →
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--color-text-muted)]">
                    Owner metadata unavailable.
                  </p>
                )}
              </PremiumCard>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <PremiumCard className="space-y-4">
                <h2 className="type-h4 text-[var(--color-text-primary)]">
                  Ownership Documents ({documents.length})
                </h2>
                {documents.length === 0 ? (
                  <EmptyState
                    title="No supporting documents uploaded"
                    description="Citizen has not attached ownership documents to this property."
                  />
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <FileText className="h-4 w-4 shrink-0 text-[var(--color-emerald-primary)]" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                              {doc.original_filename}
                            </p>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              {doc.document_type.replace('_', ' ')} ·{' '}
                              {Math.round(doc.file_size_bytes / 1024)} KB
                            </p>
                          </div>
                        </div>
                        <OutlineButton size="sm" onClick={() => void handleOpenDocument(doc.id)}>
                          Signed URL <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </OutlineButton>
                      </div>
                    ))}
                  </div>
                )}
              </PremiumCard>

              <PremiumCard className="space-y-4">
                <h2 className="type-h4 text-[var(--color-text-primary)]">
                  Verification Audit History
                </h2>
                {verificationLogs.length === 0 ? (
                  <EmptyState
                    title="No verification history yet"
                    description="Approvals and rejections recorded by administrators appear here."
                  />
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {verificationLogs.map((log) => (
                      <div key={log.id} className="py-3 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
                            {log.action}
                          </span>
                          <span className="text-xs text-[var(--color-text-muted)]">
                            {new Date(log.created_at).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {typeof log.details?.reason === 'string' && (
                          <p className="mt-1 text-xs text-[var(--color-error)]">
                            Reason: {log.details.reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </PremiumCard>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="type-h3 text-[var(--color-text-primary)]">Assessment History</h2>
                {property.verification_status === 'approved' && (
                  <Link to="/admin/assessments">
                    <PrimaryButton size="sm">Generate Assessment</PrimaryButton>
                  </Link>
                )}
              </div>
              <DataTable
                data={assessments}
                getRowKey={(r) => r.id}
                emptyTitle="No assessments generated"
                emptyDescription="Once approved, assessments issued for this property appear here."
                columns={[
                  {
                    key: 'assessment_number',
                    header: 'Assessment #',
                    render: (r) => <span className="font-mono text-xs">{r.assessment_number}</span>,
                  },
                  {
                    key: 'fy',
                    header: 'Financial Year',
                    render: (r) => <span className="text-xs">{r.financial_year}</span>,
                  },
                  {
                    key: 'total',
                    header: 'Total Payable',
                    render: (r) => (
                      <span className="font-mono text-xs">
                        {formatCurrency(Number(r.total_payable))}
                      </span>
                    ),
                  },
                  {
                    key: 'outstanding',
                    header: 'Outstanding',
                    render: (r) => (
                      <span className="font-mono text-xs text-[var(--color-warning)]">
                        {formatCurrency(Number(r.outstanding_amount))}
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

            <Modal
              open={rejectModalOpen}
              onClose={() => setRejectModalOpen(false)}
              title="Reject Property Verification"
              description={`Provide a clear governance reason for rejecting ${property.property_number}. The citizen will receive this message.`}
              footer={
                <>
                  <OutlineButton
                    onClick={() => setRejectModalOpen(false)}
                    disabled={rejectMutation.isPending}
                  >
                    Cancel
                  </OutlineButton>
                  <LoadingButton
                    loading={rejectMutation.isPending}
                    onClick={handleRejectSubmit}
                    className="bg-[var(--color-error)] text-white hover:bg-[#ff7070] hover:shadow-none"
                  >
                    Confirm Rejection
                  </LoadingButton>
                </>
              }
            >
              <Textarea
                label="Rejection Reason"
                required
                rows={4}
                placeholder="e.g., Ownership deed scan is unreadable or ward boundary mismatch requires correction."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                error={reasonError ?? undefined}
              />
            </Modal>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
