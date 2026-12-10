import { Building2, Check, FileCheck2, Landmark, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Alert } from '../feedback/Alert';
import { EmptyState, ErrorState } from '../feedback/EmptyState';
import { LoadingSpinner } from '../feedback/LoadingSpinner';
import { SkeletonLoader } from '../feedback/SkeletonLoader';
import { useToast } from '../../hooks/useToast';
import { PageContainer, Section } from '../layout/PageContainer';
import {
  IconButton,
  LoadingButton,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
} from '../ui/Button';
import { FeatureCard, GlassCard, PremiumCard, StatCard } from '../ui/Card';
import { Checkbox } from '../ui/Checkbox';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { Drawer } from '../ui/Drawer';
import { FilterDropdown } from '../ui/FilterDropdown';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Pagination } from '../ui/Pagination';
import { SearchInput } from '../ui/SearchInput';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';
import { Textarea } from '../ui/Textarea';
import { Tooltip } from '../ui/Tooltip';

interface ShowcaseSampleRow {
  id: string;
  label: string;
  ward: string;
  category: string;
  status: 'Verified' | 'Pending';
}

const SAMPLE_ROWS: ShowcaseSampleRow[] = [
  {
    id: 'PROP-101',
    label: 'Oakridge Pavilion',
    ward: 'Ward 04',
    category: 'Residential',
    status: 'Verified',
  },
  {
    id: 'PROP-102',
    label: 'Emerald Arcade',
    ward: 'Ward 08',
    category: 'Commercial',
    status: 'Pending',
  },
  {
    id: 'PROP-103',
    label: 'Solstice Courtyard',
    ward: 'Ward 02',
    category: 'Residential',
    status: 'Verified',
  },
  {
    id: 'PROP-104',
    label: 'Crestline Annex',
    ward: 'Ward 11',
    category: 'Mixed Use',
    status: 'Pending',
  },
];

export function ShowcaseInteractiveSection() {
  const { notify } = useToast();
  const [propertyName, setPropertyName] = useState('');
  const [ward, setWard] = useState('ward-04');
  const [notes, setNotes] = useState('');
  const [accepted, setAccepted] = useState(true);
  const [autoReceipts, setAutoReceipts] = useState(true);
  const [loadingBtn, setLoadingBtn] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    return SAMPLE_ROWS.filter((row) => {
      const matchesSearch =
        !search ||
        row.label.toLowerCase().includes(search.toLowerCase()) ||
        row.id.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || row.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

  const columns: ReadonlyArray<DataTableColumn<ShowcaseSampleRow>> = [
    {
      key: 'id',
      header: 'Property Ref',
      render: (r) => <span className="font-mono text-xs">{r.id}</span>,
    },
    { key: 'label', header: 'Design Sample', sortable: true, render: (r) => r.label },
    { key: 'ward', header: 'Zone', render: (r) => r.ward },
    { key: 'category', header: 'Category', render: (r) => r.category },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <span
          className={
            r.status === 'Verified'
              ? 'rounded-full bg-[var(--color-success-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-success)]'
              : 'rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-warning)]'
          }
        >
          {r.status}
        </span>
      ),
    },
  ];

  const triggerLoadingDemo = () => {
    setLoadingBtn(true);
    window.setTimeout(() => {
      setLoadingBtn(false);
      notify({
        tone: 'success',
        title: 'Verification Complete',
        description: 'Interactive loading button finished cleanly.',
      });
    }, 900);
  };

  return (
    <>
      <Section id="components" surface="secondary">
        <PageContainer className="space-y-12">
          <div>
            <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
              Component Library
            </span>
            <h2 className="type-h2 mt-2 text-[var(--color-text-primary)]">
              Buttons, Cards &amp; Interactive Controls
            </h2>
          </div>

          <PremiumCard interactive={false} className="space-y-6">
            <h3 className="type-h4 text-[var(--color-text-primary)]">Action Controls</h3>
            <div className="flex flex-wrap items-center gap-3">
              <PrimaryButton onClick={() => setModalOpen(true)}>Open Modal</PrimaryButton>
              <SecondaryButton onClick={() => setDrawerOpen(true)}>Open Drawer</SecondaryButton>
              <OutlineButton onClick={() => setConfirmOpen(true)}>Confirm Dialog</OutlineButton>
              <LoadingButton
                loading={loadingBtn}
                loadingText="Processing..."
                onClick={triggerLoadingDemo}
              >
                Run Loading Demo
              </LoadingButton>
              <Tooltip content="Quick architectural check">
                <IconButton
                  aria-label="Inspect design token action"
                  icon={
                    <Sparkles
                      className="h-4 w-4 text-[var(--color-emerald-primary)]"
                      aria-hidden="true"
                    />
                  }
                  onClick={() =>
                    notify({
                      tone: 'info',
                      title: 'Design System Ready',
                      description: 'All interaction states use semantic tokens.',
                    })
                  }
                />
              </Tooltip>
            </div>
          </PremiumCard>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Grid Token"
              value="12-Col"
              helper="Responsive CSS grid foundation"
              icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
              trend={{ text: '320px–1920px', tone: 'positive' }}
            />
            <StatCard
              label="Contrast Ratio"
              value="AAA"
              helper="Primary #F5F7F5 on #050706"
              icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              trend={{ text: 'Verified', tone: 'positive' }}
            />
            <FeatureCard
              eyebrow="Surface"
              title="GlassCard & PremiumCard"
              description="Subtle translucent layering with hairline borders and controlled elevation."
              icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
            />
            <GlassCard interactive>
              <span className="type-caption text-[var(--color-emerald-primary)] uppercase">
                Glass Surface
              </span>
              <h3 className="type-h4 mt-2 text-[var(--color-text-primary)]">Backdrop Blur</h3>
              <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                Built for sticky navigation bars, hero overlays, and floating summary panels.
              </p>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <PremiumCard interactive={false} className="space-y-5">
              <h3 className="type-h4 text-[var(--color-text-primary)]">Accessible Form Controls</h3>
              <Input
                label="Property Title"
                required
                placeholder="e.g., Horizon Residence"
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                hint="Supports keyboard focus, validation, and screen-reader hints."
                isValid={propertyName.trim().length >= 3}
              />
              <Input
                label="Sample Validation Error"
                defaultValue="Invalid Parcel Code"
                error="Parcel identifier must match municipal ward format."
              />
              <Select
                label="Municipal Zone"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                options={[
                  { label: 'Ward 04 — North Ridge', value: 'ward-04' },
                  { label: 'Ward 08 — Central Civic', value: 'ward-08' },
                  { label: 'Ward 11 — South Enclave', value: 'ward-11' },
                ]}
              />
              <Textarea
                label="Architectural Notes"
                placeholder="Enter structural or assessment remarks..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="space-y-2 pt-1">
                <Checkbox
                  label="Confirm design token compliance"
                  description="All form states maintain a 44px minimum touch height."
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                />
                <Switch
                  label="Reduced-motion safe transitions"
                  description="Respects system prefers-reduced-motion preference automatically."
                  checked={autoReceipts}
                  onChange={setAutoReceipts}
                />
              </div>
            </PremiumCard>

            <PremiumCard interactive={false} className="space-y-5">
              <h3 className="type-h4 text-[var(--color-text-primary)]">
                Feedback, Toasts &amp; Loading States
              </h3>
              <div className="flex flex-wrap gap-2.5">
                <SecondaryButton
                  size="sm"
                  onClick={() =>
                    notify({
                      tone: 'success',
                      title: 'Success Toast',
                      description: 'Record saved.',
                    })
                  }
                >
                  Success Toast
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  onClick={() =>
                    notify({
                      tone: 'warning',
                      title: 'Warning Toast',
                      description: 'Review pending.',
                    })
                  }
                >
                  Warning Toast
                </SecondaryButton>
                <SecondaryButton
                  size="sm"
                  onClick={() =>
                    notify({
                      tone: 'error',
                      title: 'Error Toast',
                      description: 'Validation issue.',
                    })
                  }
                >
                  Error Toast
                </SecondaryButton>
              </div>

              <Alert
                tone="info"
                title="System Feedback Architecture"
                description="Inline alerts, live-region toasts, skeletons, empty states, and retryable error panels."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                  <LoadingSpinner label="Syncing component..." />
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                  <SkeletonLoader lines={2} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <EmptyState
                  title="Empty State"
                  description="Shown when filters return zero matching records."
                  icon={<FileCheck2 className="h-5 w-5" aria-hidden="true" />}
                  className="py-6"
                />
                <ErrorState
                  title="Error Recovery"
                  description="Offers explicit retry affordance."
                  onRetry={() =>
                    notify({ tone: 'info', title: 'Retry Triggered', description: 'Refreshing...' })
                  }
                  className="py-6"
                />
              </div>
            </PremiumCard>
          </div>
        </PageContainer>
      </Section>

      <Section id="grid-table">
        <PageContainer className="space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
                Data &amp; Responsive Grids
              </span>
              <h2 className="type-h2 mt-2 text-[var(--color-text-primary)]">
                DataTable, Search &amp; Pagination Foundation
              </h2>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Filter sample records..."
                wrapperClassName="sm:w-64"
              />
              <FilterDropdown
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { label: 'Verified', value: 'Verified' },
                  { label: 'Pending', value: 'Pending' },
                ]}
                placeholder="All statuses"
              />
            </div>
          </div>

          <DataTable
            columns={columns}
            data={filteredRows}
            getRowKey={(row) => row.id}
            emptyTitle="No matching showcase records"
            emptyDescription="Clear the search query or filter dropdown to restore sample rows."
          />

          <Pagination page={page} totalPages={3} onPageChange={setPage} />
        </PageContainer>
      </Section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Design System Modal"
        description="Keyboard-accessible dialog with Escape dismissal and backdrop blur."
        footer={
          <>
            <OutlineButton onClick={() => setModalOpen(false)}>Close</OutlineButton>
            <PrimaryButton
              leftIcon={<Check className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                setModalOpen(false);
                notify({ tone: 'success', title: 'Modal Confirmed' });
              }}
            >
              Confirm
            </PrimaryButton>
          </>
        }
      >
        <p className="type-body-sm text-[var(--color-text-secondary)]">
          Modals lock background scroll, preserve focus contrast, and transition smoothly using
          Framer Motion.
        </p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Slide-Over Drawer"
        description="Used for mobile navigation and contextual property detail inspection."
      >
        <p className="type-body-sm text-[var(--color-text-secondary)]">
          Supports left or right anchoring, Escape-to-close, and responsive touch spacing.
        </p>
      </Drawer>

      <ConfirmationDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          notify({ tone: 'warning', title: 'Confirmed Action', description: 'Dialog closed.' });
        }}
        title="Confirm Action"
        description="Standardized confirmation overlay for destructive or irreversible operations."
        confirmLabel="Proceed"
      />
    </>
  );
}
