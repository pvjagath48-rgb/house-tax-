import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, ExternalLink, FileText, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { Property } from '../../types/portal';
import { formatInteger } from '../../utils/formatters';

export function AdminVerificationPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Property | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['admin', 'verification-queue'],
    queryFn: ({ signal }) =>
      adminService.listProperties({ page: 1, limit: 50, verificationStatus: 'pending' }, signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const activePropertyId = selectedId ?? pendingQuery.data?.data?.[0]?.id ?? '';

  const detailQuery = useQuery({
    queryKey: ['admin', 'property', activePropertyId],
    queryFn: ({ signal }) => adminService.getProperty(activePropertyId, signal),
    enabled: Boolean(activePropertyId),
  });

  const approveMutation = useMutation({
    mutationFn: (propertyId: string) => adminService.approveProperty(propertyId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'verification-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setSelectedId(null);
      notify({
        tone: 'success',
        title: 'Application Approved',
        description: `${updated.property_number} approved and owner notified.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Approval Failed',
        description: err instanceof ApiError ? err.message : 'Unable to approve submission.',
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ propertyId, reason }: { propertyId: string; reason: string }) =>
      adminService.rejectProperty(propertyId, reason),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'verification-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setRejectTarget(null);
      setRejectReason('');
      setReasonError(null);
      setSelectedId(null);
      notify({
        tone: 'warning',
        title: 'Application Rejected',
        description: `${updated.property_number} rejected and citizen notified.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Rejection Failed',
        description: err instanceof ApiError ? err.message : 'Unable to reject submission.',
      });
    },
  });

  const handleOpenDocument = async (docId: string) => {
    try {
      const signedUrl = await adminService.getDocumentSignedUrl(docId);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Document Access Error',
        description: err instanceof ApiError ? err.message : 'Unable to open document.',
      });
    }
  };

  const handleRejectConfirm = () => {
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 10) {
      setReasonError('Rejection reason must be at least 10 characters.');
      return;
    }
    setReasonError(null);
    rejectMutation.mutate({ propertyId: rejectTarget.id, reason: trimmed });
  };

  const wardNameMap = new Map(
    (wardsQuery.data ?? []).map((w) => [w.wardId, `${w.wardCode} — ${w.wardName}`]),
  );

  const pendingList = pendingQuery.data?.data ?? [];
  const activeDetail = detailQuery.data;

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Property Verification' },
      ]}
    >
      <div className="space-y-6">
        <div>
          <p className="type-caption font-semibold tracking-widest text-[var(--color-emerald-primary)] uppercase">
            Governance Review Queue
          </p>
          <h1 className="type-h2 mt-1 text-[var(--color-text-primary)]">
            Property Verification Centre
          </h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Review citizen property submissions, verify uploaded ownership documents via signed
            URLs, and record approval or reasoned rejection decisions.
          </p>
        </div>

        {pendingQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : pendingQuery.isError ? (
          <ErrorState
            title="Unable to load verification queue"
            description="Could not fetch pending property applications."
            onRetry={() => void pendingQuery.refetch()}
          />
        ) : pendingList.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6 text-[var(--color-emerald-primary)]" />}
            title="Verification queue is empty"
            description="There are no pending property applications awaiting review right now."
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {pendingList.map((prop) => {
                const isSelected = prop.id === activePropertyId;
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => setSelectedId(prop.id)}
                    className={`w-full cursor-pointer rounded-[var(--radius-lg)] border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--color-emerald-border)] bg-[var(--color-surface-elevated)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[var(--color-emerald-primary)]">
                        {prop.property_number}
                      </span>
                      <StatusBadge status={prop.verification_status} />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[var(--color-text-primary)]">
                      {prop.address_line}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {wardNameMap.get(prop.ward_id) ?? 'Assigned Ward'} ·{' '}
                      <span className="capitalize">{prop.property_type.replace('_', ' ')}</span> ·{' '}
                      Submitted {new Date(prop.created_at).toLocaleDateString('en-IN')}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7">
              {detailQuery.isLoading || !activeDetail ? (
                <PremiumCard>
                  <SkeletonLoader lines={6} />
                </PremiumCard>
              ) : (
                <PremiumCard className="space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                    <div>
                      <p className="font-mono text-xs text-[var(--color-emerald-primary)]">
                        {activeDetail.property.property_number}
                      </p>
                      <h2 className="type-h3 mt-1 text-[var(--color-text-primary)]">
                        {activeDetail.property.address_line}, {activeDetail.property.city}
                      </h2>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Owner: {activeDetail.owner?.full_name ?? 'Citizen'} (
                        {activeDetail.owner?.email ?? '—'})
                      </p>
                    </div>
                    <Link
                      to={`/admin/properties/${activeDetail.property.id}`}
                      className="text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
                    >
                      Full Record →
                    </Link>
                  </div>

                  <dl className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">Ward</dt>
                      <dd className="mt-0.5 text-sm text-[var(--color-text-primary)]">
                        {activeDetail.ward
                          ? `${activeDetail.ward.code} — ${activeDetail.ward.name}`
                          : activeDetail.property.ward_id}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">Property Type</dt>
                      <dd className="mt-0.5 text-sm capitalize text-[var(--color-text-primary)]">
                        {activeDetail.property.property_type.replace('_', ' ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">Usage</dt>
                      <dd className="mt-0.5 text-sm capitalize text-[var(--color-text-primary)]">
                        {activeDetail.property.usage_category.replace('_', ' ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">Built-up Area</dt>
                      <dd className="mt-0.5 font-mono text-sm">
                        {formatInteger(Number(activeDetail.property.built_up_area_sqft))} sq.ft
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">Land Area</dt>
                      <dd className="mt-0.5 font-mono text-sm">
                        {formatInteger(Number(activeDetail.property.land_area_sqft))} sq.ft
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-[var(--color-text-muted)]">
                        Construction Year
                      </dt>
                      <dd className="mt-0.5 text-sm">{activeDetail.property.construction_year}</dd>
                    </div>
                  </dl>

                  <div className="space-y-3">
                    <h3 className="type-h4 text-[var(--color-text-primary)]">
                      Submitted Documents ({activeDetail.documents.length})
                    </h3>
                    {activeDetail.documents.length === 0 ? (
                      <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-xs text-[var(--color-text-muted)]">
                        No documents uploaded with this submission.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3">
                        {activeDetail.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between gap-2 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <FileText className="h-4 w-4 shrink-0 text-[var(--color-emerald-primary)]" />
                              <span className="truncate text-xs text-[var(--color-text-primary)]">
                                {doc.original_filename}
                              </span>
                            </div>
                            <OutlineButton
                              size="sm"
                              onClick={() => void handleOpenDocument(doc.id)}
                            >
                              Inspect <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </OutlineButton>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--color-border)] pt-4">
                    <OutlineButton
                      onClick={() => setRejectTarget(activeDetail.property)}
                      className="border-[var(--color-error)]/40 text-[var(--color-error)] hover:bg-[var(--color-error)]/10"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject with Reason
                    </OutlineButton>
                    <LoadingButton
                      loading={approveMutation.isPending}
                      onClick={() => approveMutation.mutate(activeDetail.property.id)}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve Submission
                    </LoadingButton>
                  </div>
                </PremiumCard>
              )}
            </div>
          </div>
        )}

        <Modal
          open={Boolean(rejectTarget)}
          onClose={() => setRejectTarget(null)}
          title="Reject Property Application"
          description={
            rejectTarget
              ? `Explain why ${rejectTarget.property_number} cannot be verified.`
              : undefined
          }
          footer={
            <>
              <OutlineButton
                onClick={() => setRejectTarget(null)}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </OutlineButton>
              <LoadingButton
                loading={rejectMutation.isPending}
                onClick={handleRejectConfirm}
                className="bg-[var(--color-error)] text-white hover:bg-[#ff7070] hover:shadow-none"
              >
                Submit Rejection
              </LoadingButton>
            </>
          }
        >
          <Textarea
            label="Rejection Reason"
            required
            rows={4}
            placeholder="Specify missing ownership proof, mismatched built-up area, or unclear document scans."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            error={reasonError ?? undefined}
          />
        </Modal>
      </div>
    </AdminLayout>
  );
}
