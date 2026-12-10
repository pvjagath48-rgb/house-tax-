import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, FileUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/feedback/Alert';
import { StatusBadge } from '../../components/portal/StatusBadge';
import {
  LoadingButton,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { PremiumCard } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { profileService } from '../../services/profile.service';
import { propertyService } from '../../services/property.service';
import type { DocumentType, Property } from '../../types/portal';

const wizardSchema = z.object({
  propertyName: z.string().trim().min(2, 'Property name must be at least 2 characters').max(120),
  propertyType: z.enum(['residential', 'commercial', 'industrial', 'mixed_use', 'vacant_land']),
  usageCategory: z.enum(['self_occupied', 'rented', 'commercial', 'institutional']),
  wardId: z.string().uuid('Please select a valid municipal ward'),
  addressLine: z.string().trim().min(5, 'Address must be at least 5 characters').max(250),
  city: z.string().trim().min(2, 'City is required').max(100),
  postalCode: z.string().trim().min(4, 'Postal code is required').max(16),
  landAreaSqft: z.coerce.number().min(0, 'Land area cannot be negative'),
  builtUpAreaSqft: z.coerce.number().min(0, 'Built-up area cannot be negative'),
  constructionYear: z.coerce.number().int().min(1800).max(2100),
  floors: z.coerce.number().int().min(1).max(200),
});

type WizardFormValues = z.infer<typeof wizardSchema>;

interface QueuedDoc {
  id: string;
  file: File;
  documentType: DocumentType;
  progress: number;
  status: 'queued' | 'uploading' | 'uploaded' | 'error';
  error?: string;
}

const STEPS = [
  'Property Information',
  'Ownership Confirmation',
  'Document Upload',
  'Review',
  'Confirmation',
] as const;

export function RegisterPropertyPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(0);
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(true);
  const [queuedDocs, setQueuedDocs] = useState<QueuedDoc[]>([]);
  const [selectedDocType, setSelectedDocType] = useState<DocumentType>('ownership_deed');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdProperty, setCreatedProperty] = useState<Property | null>(null);

  const wardsQuery = useQuery({
    queryKey: ['public-wards'],
    queryFn: ({ signal }) => profileService.listWards(signal),
  });

  const {
    register,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<WizardFormValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      propertyType: 'residential',
      usageCategory: 'self_occupied',
      constructionYear: new Date().getFullYear(),
      floors: 1,
      landAreaSqft: 0,
      builtUpAreaSqft: 0,
    },
  });

  const wards = wardsQuery.data ?? [];

  const handleStepNext = async () => {
    setSubmitError(null);
    if (step === 0) {
      const valid = await trigger();
      if (!valid) return;
    }
    if (step === 1 && !ownershipConfirmed) {
      setSubmitError('Please confirm your ownership declaration before continuing.');
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const additions: QueuedDoc[] = [];
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        notify({
          tone: 'error',
          title: 'File Too Large',
          description: `${file.name} exceeds the 5 MB limit.`,
        });
        continue;
      }
      additions.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        documentType: selectedDocType,
        progress: 0,
        status: 'queued',
      });
    }
    setQueuedDocs((prev) => [...prev, ...additions]);
    e.target.value = '';
  };

  const handleFinalSubmit = async () => {
    if (submitting || createdProperty) return;
    const valid = await trigger();
    if (!valid) {
      setStep(0);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const values = getValues();
      const created = await propertyService.register(values);

      for (const doc of queuedDocs) {
        setQueuedDocs((prev) =>
          prev.map((d) => (d.id === doc.id ? { ...d, status: 'uploading', progress: 10 } : d)),
        );
        try {
          await propertyService.uploadDocumentWithProgress(
            created.id,
            doc.file,
            doc.documentType,
            (pct) => {
              setQueuedDocs((prev) =>
                prev.map((d) => (d.id === doc.id ? { ...d, progress: pct } : d)),
              );
            },
          );
          setQueuedDocs((prev) =>
            prev.map((d) => (d.id === doc.id ? { ...d, status: 'uploaded', progress: 100 } : d)),
          );
        } catch (uploadErr) {
          setQueuedDocs((prev) =>
            prev.map((d) =>
              d.id === doc.id
                ? {
                    ...d,
                    status: 'error',
                    error: uploadErr instanceof ApiError ? uploadErr.message : 'Upload failed',
                  }
                : d,
            ),
          );
        }
      }

      setCreatedProperty(created);
      await queryClient.invalidateQueries({ queryKey: ['citizen-properties'] });
      notify({
        tone: 'success',
        title: 'Property Registered',
        description: `Property ${created.property_number} submitted for verification.`,
      });
      setStep(4);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Property registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const currentValues = getValues();
  const selectedWardName =
    wards.find((w) => w.id === currentValues.wardId)?.name ?? currentValues.wardId;

  return (
    <CitizenLayout
      breadcrumbs={[
        { label: 'Citizen Portal', to: '/dashboard' },
        { label: 'My Properties', to: '/properties' },
        { label: 'Register Property' },
      ]}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="type-h1 text-[var(--color-text-primary)]">Register Property</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Submit property metadata and ownership proof for municipal verification.
          </p>
        </div>

        {/* Stepper */}
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <li
                key={label}
                className={`rounded-[var(--radius-md)] border px-3 py-2 text-xs ${
                  active
                    ? 'border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]'
                    : done
                      ? 'border-[var(--color-success)]/40 bg-[var(--color-surface)] text-[var(--color-text-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)]'
                }`}
              >
                <span className="font-mono font-bold">0{idx + 1}</span> {label}
              </li>
            );
          })}
        </ol>

        {submitError && <Alert tone="error" title="Submission Notice" description={submitError} />}

        <PremiumCard interactive={false} className="space-y-6">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="type-h3 text-[var(--color-text-primary)]">
                Step 1 · Property Information
              </h2>
              <Input
                label="Property Name"
                required
                placeholder="e.g., Emerald Residency Flat 4B"
                error={errors.propertyName?.message}
                {...register('propertyName')}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Property Type"
                  required
                  error={errors.propertyType?.message}
                  options={[
                    { label: 'Residential', value: 'residential' },
                    { label: 'Commercial', value: 'commercial' },
                    { label: 'Industrial', value: 'industrial' },
                    { label: 'Mixed Use', value: 'mixed_use' },
                    { label: 'Vacant Land', value: 'vacant_land' },
                  ]}
                  {...register('propertyType')}
                />
                <Select
                  label="Occupancy Type"
                  required
                  error={errors.usageCategory?.message}
                  options={[
                    { label: 'Self Occupied', value: 'self_occupied' },
                    { label: 'Rented', value: 'rented' },
                    { label: 'Commercial Use', value: 'commercial' },
                    { label: 'Institutional', value: 'institutional' },
                  ]}
                  {...register('usageCategory')}
                />
              </div>

              <Select
                label="Municipal Ward"
                required
                placeholder={wardsQuery.isLoading ? 'Loading wards...' : 'Select ward'}
                error={errors.wardId?.message}
                options={wards.map((w) => ({
                  label: `${w.code} — ${w.name} (${w.zone})`,
                  value: w.id,
                }))}
                {...register('wardId')}
              />

              <Input
                label="Property Address"
                required
                placeholder="Street, Plot / Door Number"
                error={errors.addressLine?.message}
                {...register('addressLine')}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="City" required error={errors.city?.message} {...register('city')} />
                <Input
                  label="Postal Code"
                  required
                  error={errors.postalCode?.message}
                  {...register('postalCode')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Land Area (sq.ft)"
                  type="number"
                  step="0.01"
                  required
                  error={errors.landAreaSqft?.message}
                  {...register('landAreaSqft')}
                />
                <Input
                  label="Building / Built-up Area (sq.ft)"
                  type="number"
                  step="0.01"
                  required
                  error={errors.builtUpAreaSqft?.message}
                  {...register('builtUpAreaSqft')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Construction Year"
                  type="number"
                  required
                  error={errors.constructionYear?.message}
                  {...register('constructionYear')}
                />
                <Input
                  label="Number of Floors"
                  type="number"
                  required
                  error={errors.floors?.message}
                  {...register('floors')}
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <h2 className="type-h3 text-[var(--color-text-primary)]">
                Step 2 · Ownership Information
              </h2>
              <p className="type-body-sm text-[var(--color-text-secondary)]">
                Ownership is automatically bound server-side to your authenticated NIVARA citizen
                account.
              </p>

              <dl className="grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Registered Owner</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {user?.full_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Email</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {user?.email}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Phone</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {user?.phone ?? 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Correspondence Address</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {user?.address ?? 'Not specified'}
                  </dd>
                </div>
              </dl>

              <Checkbox
                label="I confirm that the submitted property details are accurate"
                description="All submissions enter Pending status until verified by a municipal administrator."
                checked={ownershipConfirmed}
                onChange={(e) => setOwnershipConfirmed(e.target.checked)}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="type-h3 text-[var(--color-text-primary)]">Step 3 · Document Upload</h2>
              <p className="type-body-sm text-[var(--color-text-secondary)]">
                Attach supporting ownership records (PDF, JPG, PNG · max 5 MB each). Files are
                stored privately.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Document Category"
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value as DocumentType)}
                  options={[
                    { label: 'Ownership Deed', value: 'ownership_deed' },
                    { label: 'Previous Tax History', value: 'tax_history' },
                    { label: 'Building Plan', value: 'building_plan' },
                    { label: 'Identity Proof', value: 'identity_proof' },
                    { label: 'Other', value: 'other' },
                  ]}
                />

                <div className="flex flex-col justify-end">
                  <label className="type-label inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] px-4 text-sm text-[var(--color-emerald-primary)] hover:bg-[var(--color-emerald-primary)]/20">
                    <FileUp className="h-4 w-4" aria-hidden="true" />
                    <span>Select Document File</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      multiple
                      onChange={handleFileAdd}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {queuedDocs.length > 0 && (
                <ul className="space-y-2.5">
                  {queuedDocs.map((doc) => (
                    <li
                      key={doc.id}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                            {doc.file.name}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {doc.documentType.replace('_', ' ')} ·{' '}
                            {(doc.file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${doc.file.name}`}
                          onClick={() =>
                            setQueuedDocs((prev) => prev.filter((item) => item.id !== doc.id))
                          }
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[var(--color-text-secondary)] hover:text-[var(--color-error)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="type-h3 text-[var(--color-text-primary)]">
                  Step 4 · Review &amp; Submit
                </h2>
                <SecondaryButton size="sm" onClick={() => setStep(0)}>
                  Edit Details
                </SecondaryButton>
              </div>

              <dl className="grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Property Name</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {currentValues.propertyName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Type &amp; Occupancy</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)] capitalize">
                    {currentValues.propertyType.replace('_', ' ')} ·{' '}
                    {currentValues.usageCategory.replace('_', ' ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Ward</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {selectedWardName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Address</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {currentValues.addressLine}, {currentValues.city} {currentValues.postalCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">
                    Areas (Built-up / Land)
                  </dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {currentValues.builtUpAreaSqft} / {currentValues.landAreaSqft} sq.ft
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">Queued Documents</dt>
                  <dd className="mt-1 font-medium text-[var(--color-text-primary)]">
                    {queuedDocs.length} file(s)
                  </dd>
                </div>
              </dl>

              {submitting && queuedDocs.length > 0 && (
                <div className="space-y-2">
                  {queuedDocs.map((d) => (
                    <div key={d.id} className="space-y-1">
                      <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                        <span>{d.file.name}</span>
                        <span>{d.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[var(--color-emerald-primary)] transition-all"
                          style={{ width: `${d.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 4 && createdProperty && (
            <div className="space-y-5 py-4 text-center">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </span>
              <div>
                <h2 className="type-h2 text-[var(--color-text-primary)]">Registration Submitted</h2>
                <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                  Your property has been assigned reference{' '}
                  <strong className="font-mono text-[var(--color-emerald-primary)]">
                    {createdProperty.property_number}
                  </strong>
                  .
                </p>
              </div>
              <div className="flex justify-center">
                <StatusBadge status={createdProperty.verification_status} />
              </div>
              <p className="type-body-sm mx-auto max-w-md text-[var(--color-text-muted)]">
                Next step: Municipal administrators will verify your property details and uploaded
                ownership records before issuing tax assessments.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <PrimaryButton onClick={() => navigate(`/properties/${createdProperty.id}`)}>
                  View Property Details
                </PrimaryButton>
                <OutlineButton onClick={() => navigate('/properties')}>
                  Go to My Properties
                </OutlineButton>
              </div>
            </div>
          )}

          {step < 4 && (
            <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-5">
              <OutlineButton
                disabled={step === 0 || submitting}
                leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                Previous
              </OutlineButton>

              {step < 3 ? (
                <PrimaryButton
                  rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void handleStepNext()}
                >
                  Continue
                </PrimaryButton>
              ) : (
                <LoadingButton
                  loading={submitting}
                  loadingText="Submitting registration..."
                  onClick={() => void handleFinalSubmit()}
                >
                  Submit Property Registration
                </LoadingButton>
              )}
            </div>
          )}
        </PremiumCard>
      </div>
    </CitizenLayout>
  );
}
