import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, FileUp } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { assessmentService } from '../../services/assessment.service';
import { profileService } from '../../services/profile.service';
import { propertyService } from '../../services/property.service';
import type { DocumentType } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

export function PropertyDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [docType, setDocType] = useState<DocumentType>('ownership_deed');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const propertyQuery = useQuery({
    queryKey: ['citizen-property', id],
    queryFn: ({ signal }) => propertyService.getById(id, signal),
    enabled: Boolean(id),
  });

  const documentsQuery = useQuery({
    queryKey: ['citizen-property-docs', id],
    queryFn: ({ signal }) => propertyService.listDocuments(id, signal),
    enabled: Boolean(id),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: ({ signal }) => assessmentService.list(1, 50, signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['public-wards'],
    queryFn: ({ signal }) => profileService.listWards(signal),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      propertyService.uploadDocumentWithProgress(id, file, docType, (pct) =>
        setUploadProgress(pct),
      ),
    onSuccess: () => {
      setUploadProgress(null);
      void queryClient.invalidateQueries({ queryKey: ['citizen-property-docs', id] });
      notify({ tone: 'success', title: 'Document Uploaded' });
    },
    onError: (err) => {
      setUploadProgress(null);
      notify({
        tone: 'error',
        title: 'Upload Failed',
        description: err instanceof ApiError ? err.message : 'Could not upload document.',
      });
    },
  });

  const handleOpenDocument = async (docId: string) => {
    try {
      const { signedUrl } = await propertyService.getSignedDocumentUrl(docId);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Download Failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate signed URL.',
      });
    }
  };

  const property = propertyQuery.data;
  const documents = documentsQuery.data ?? [];
  const propertyAssessments = (assessmentsQuery.data?.items ?? []).filter(
    (a) => a.property_id === id,
  );
  const wardName =
    wardsQuery.data?.find((w) => w.id === property?.ward_id)?.name ?? property?.ward_id;

  return (
    <CitizenLayout
      breadcrumbs={[
        { label: 'Citizen Portal', to: '/dashboard' },
        { label: 'My Properties', to: '/properties' },
        { label: property?.property_number ?? 'Property Details' },
      ]}
    >
      <div className="space-y-6">
        <OutlineButton
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate('/properties')}
        >
          Back to My Properties
        </OutlineButton>

        {propertyQuery.isLoading ? (
          <PremiumCard interactive={false}>
            <SkeletonLoader lines={5} />
          </PremiumCard>
        ) : propertyQuery.isError || !property ? (
          <ErrorState
            title="Property Unavailable"
            description="This property could not be loaded or you are not authorized to view it."
            onRetry={() => void propertyQuery.refetch()}
          />
        ) : (
          <>
            <PremiumCard interactive={false} className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
                    {property.property_number}
                  </span>
                  <h1 className="type-h2 mt-1 text-[var(--color-text-primary)]">
                    {property.property_name || property.address_line}
                  </h1>
                  <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                    {property.address_line}, {property.city} {property.postal_code}
                  </p>
                </div>
                <StatusBadge status={property.verification_status} />
              </div>

              {property.verification_status === 'rejected' && property.rejection_reason && (
                <Alert
                  tone="error"
                  title="Verification Rejected"
                  description={property.rejection_reason}
                />
              )}

              <dl className="grid grid-cols-2 gap-4 border-t border-[var(--color-border)] pt-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Ward</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">{wardName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Property Type</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)] capitalize">
                    {property.property_type.replace('_', ' ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Occupancy</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)] capitalize">
                    {property.usage_category.replace('_', ' ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Built-up Area</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {property.built_up_area_sqft} sq.ft
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Land Area</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {property.land_area_sqft} sq.ft
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">
                    Construction Year / Floors
                  </dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {property.construction_year} · {property.floors} floor(s)
                  </dd>
                </div>
              </dl>
            </PremiumCard>

            {/* Documents Section */}
            <div id="documents">
              <PremiumCard interactive={false} className="space-y-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="type-h3 text-[var(--color-text-primary)]">
                      Ownership Documents
                    </h2>
                    <p className="type-body-sm text-[var(--color-text-secondary)]">
                      Private verified storage · PDF, JPG, PNG (max 5 MB).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Select
                      aria-label="Document type"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as DocumentType)}
                      options={[
                        { label: 'Ownership Deed', value: 'ownership_deed' },
                        { label: 'Tax History', value: 'tax_history' },
                        { label: 'Building Plan', value: 'building_plan' },
                        { label: 'Identity Proof', value: 'identity_proof' },
                        { label: 'Other', value: 'other' },
                      ]}
                    />
                    <label className="type-label inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-emerald-primary)] px-4 text-sm text-[var(--color-text-inverse)]">
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {uploadProgress !== null
                          ? `Uploading ${uploadProgress}%`
                          : 'Upload Document'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        disabled={uploadMutation.isPending}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadMutation.mutate(file);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {documents.length === 0 ? (
                  <EmptyState
                    title="No Documents Uploaded"
                    description="Upload ownership deeds or identity proofs to support administrative verification."
                    className="py-6"
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4"
                      >
                        <div>
                          <p className="font-medium text-[var(--color-text-primary)]">
                            {doc.original_filename}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {doc.document_type.replace('_', ' ')} ·{' '}
                            {(doc.file_size_bytes / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <OutlineButton
                          size="sm"
                          leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                          onClick={() => void handleOpenDocument(doc.id)}
                        >
                          Signed Download
                        </OutlineButton>
                      </li>
                    ))}
                  </ul>
                )}
              </PremiumCard>
            </div>

            {/* Assessment History */}
            <PremiumCard interactive={false} className="space-y-4">
              <h2 className="type-h3 text-[var(--color-text-primary)]">Tax Assessment History</h2>
              {propertyAssessments.length === 0 ? (
                <EmptyState
                  title="No Assessments Yet"
                  description="Once approved, assessments issued for this property will appear here."
                  className="py-6"
                />
              ) : (
                <div className="space-y-3">
                  {propertyAssessments.map((assess) => (
                    <div
                      key={assess.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4"
                    >
                      <div>
                        <Link
                          to={`/assessments/${assess.id}`}
                          className="font-mono text-sm font-semibold text-[var(--color-emerald-primary)] hover:underline"
                        >
                          {assess.assessment_number} · FY {assess.financial_year}
                        </Link>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          Due {assess.due_date} · Total{' '}
                          {formatCurrency(Number(assess.total_payable))}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={assess.status} />
                        {Number(assess.outstanding_amount) > 0 && (
                          <PrimaryButton
                            size="sm"
                            onClick={() => navigate(`/payments?assessmentId=${assess.id}`)}
                          >
                            Pay {formatCurrency(Number(assess.outstanding_amount))}
                          </PrimaryButton>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </PremiumCard>
          </>
        )}
      </div>
    </CitizenLayout>
  );
}
