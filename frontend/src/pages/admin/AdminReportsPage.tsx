import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { Button, LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { SearchInput } from '../../components/ui/SearchInput';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type {
  AssessmentStatus,
  PaymentStatus,
  PropertyType,
  ReportCatalogItem,
  ReportCategory,
  ReportOutputFormat,
} from '../../types/portal';

const DEFAULT_REPORT_CATALOG: ReadonlyArray<ReportCatalogItem> = [
  {
    id: 'property_register',
    name: 'Property Register Report',
    description: 'Complete inventory of active registered properties, area metrics, and ward assignments.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'citizen_register',
    name: 'Citizen Register Report',
    description: 'Directory of registered municipal taxpayer accounts, status, and linked property counts.',
    availableFilters: ['from', 'to', 'wardId', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'property_verification',
    name: 'Property Verification Report',
    description: 'Audit of property verification queue status, approvals, rejections, and review dates.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'tax_assessment',
    name: 'Tax Assessment Report',
    description: 'Detailed assessment ledger with base tax, rebates, penalties, net paid, and balances.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'payment_collection',
    name: 'Payment Collection Report',
    description: 'Verified and captured payment transactions reconciled with assessment and property details.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'paymentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'refund_report',
    name: 'Refund Report',
    description: 'Processed, pending, and failed payment refunds with parent transaction references.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'outstanding_dues',
    name: 'Outstanding Dues Report',
    description: 'Active unpaid and partially paid assessments with net outstanding balance and due dates.',
    availableFilters: ['from', 'to', 'financialYear', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'defaulters',
    name: 'Defaulters Report',
    description: 'Past-due assessments exceeding payment due dates with overdue day ageing and contact info.',
    availableFilters: ['financialYear', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'ward_wise_collection',
    name: 'Ward-wise Collection Report',
    description: 'Ward-level financial summary comparing assessed demand, gross/net collections, and efficiency.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'monthly_collection',
    name: 'Monthly Collection Report',
    description: 'Month-by-month revenue aggregation showing gross receipts, refunds, and net collections.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'yearly_financial',
    name: 'Yearly Financial Report',
    description: 'Financial-year consolidated statement covering assessments, collections, refunds, and recovery %.',
    availableFilters: ['financialYear', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'property_distribution',
    name: 'Property Distribution Report',
    description: 'Portfolio breakdown by property category, usage class, verification state, and built-up area.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'payment_reconciliation',
    name: 'Payment Reconciliation Report',
    description: 'Cross-table audit comparing assessment paid totals against captured payments minus processed refunds.',
    availableFilters: ['financialYear', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
];

export function AdminReportsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<ReportCategory>('tax_assessment');
  const [outputFormat, setOutputFormat] = useState<ReportOutputFormat>('pdf');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [wardId, setWardId] = useState('');
  const [financialYear, setFinancialYear] = useState('');
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4' | ''>('');
  const [month, setMonth] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType | ''>('');
  const [assessmentStatus, setAssessmentStatus] = useState<AssessmentStatus | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [search, setSearch] = useState('');
  const [downloading, setDownloading] = useState<'csv' | 'xlsx' | 'pdf' | null>(null);
  const [downloadingJobId, setDownloadingJobId] = useState<string | null>(null);

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const jobsQuery = useQuery({
    queryKey: ['admin', 'report-jobs'],
    queryFn: ({ signal }) => adminService.listReportJobs({ page: 1, limit: 20 }, signal),
    refetchInterval: (query) => {
      const items = query.state.data?.data ?? [];
      const hasActive = items.some((j) => j.status === 'queued' || j.status === 'processing');
      return hasActive ? 3000 : false;
    },
  });

  const catalog = jobsQuery.data?.meta?.catalog?.length
    ? jobsQuery.data.meta.catalog
    : DEFAULT_REPORT_CATALOG;

  const selectedMeta =
    catalog.find((item) => item.id === category) ?? DEFAULT_REPORT_CATALOG[3]!;

  const reportQuery = useQuery({
    queryKey: [
      'admin',
      'reports',
      {
        category,
        from,
        to,
        wardId,
        financialYear,
        quarter,
        month,
        propertyType,
        assessmentStatus,
        paymentStatus,
        search,
      },
    ],
    queryFn: ({ signal }) =>
      adminService.getReport(
        {
          category,
          from: from || undefined,
          to: to || undefined,
          wardId: wardId || undefined,
          financialYear: financialYear || undefined,
          quarter: quarter || undefined,
          month: month || undefined,
          propertyType: propertyType || undefined,
          assessmentStatus: assessmentStatus || undefined,
          paymentStatus: paymentStatus || undefined,
          search: search || undefined,
        },
        signal,
      ),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      adminService.generateReportJob({
        reportType: category,
        outputFormat,
        filters: {
          from: from || undefined,
          to: to || undefined,
          wardId: wardId || undefined,
          financialYear: financialYear || undefined,
          quarter: quarter || undefined,
          month: month || undefined,
          propertyType: propertyType || undefined,
          assessmentStatus: assessmentStatus || undefined,
          paymentStatus: paymentStatus || undefined,
          search: search || undefined,
        },
      }),
    onSuccess: (job) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'report-jobs'] });
      notify({
        tone: job.status === 'failed' ? 'error' : 'success',
        title:
          job.status === 'completed'
            ? 'Report Generated & Stored'
            : job.status === 'failed'
              ? 'Report Generation Failed'
              : 'Report Queued',
        description:
          job.status === 'completed'
            ? `${selectedMeta.name} (${job.output_format.toUpperCase()}) ready with ${job.record_count} record(s).`
            : (job.error_message ?? 'Processing report in background.'),
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Report Generation Failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate report.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (jobId: string) => adminService.deleteReportJob(jobId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'report-jobs'] });
      notify({
        tone: 'info',
        title: 'Report Deleted',
        description: 'Stored report file and history entry removed.',
      });
    },
  });

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleDirectDownload = async (format: 'csv' | 'xlsx' | 'pdf') => {
    setDownloading(format);
    try {
      const blob = await adminService.downloadReport({
        category,
        format,
        from: from || undefined,
        to: to || undefined,
        wardId: wardId || undefined,
        financialYear: financialYear || undefined,
        quarter: quarter || undefined,
        month: month || undefined,
        propertyType: propertyType || undefined,
        assessmentStatus: assessmentStatus || undefined,
        paymentStatus: paymentStatus || undefined,
        search: search || undefined,
      });
      triggerBlobDownload(blob, `NIVARA-${category}.${format}`);
      notify({
        tone: 'success',
        title: `Exported ${format.toUpperCase()} Report`,
        description: `Downloaded NIVARA-${category}.${format} from live backend dataset.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Export Failed',
        description: err instanceof ApiError ? err.message : 'Unable to export report.',
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleSecureJobDownload = async (jobId: string, filename: string) => {
    setDownloadingJobId(jobId);
    try {
      const blob = await adminService.downloadReportJobBlob(jobId);
      triggerBlobDownload(blob, filename);
      notify({
        tone: 'success',
        title: 'Secure Report Downloaded',
        description: `${filename} downloaded via authenticated administrator stream.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Download Failed',
        description: err instanceof ApiError ? err.message : 'Could not retrieve stored report.',
      });
    } finally {
      setDownloadingJobId(null);
    }
  };

  const handleOpenSignedUrl = async (jobId: string) => {
    try {
      const result = await adminService.getReportJobSignedUrl(jobId);
      window.open(result.signedUrl, '_blank', 'noopener,noreferrer');
      notify({
        tone: 'info',
        title: 'Short-Lived Signed URL Issued',
        description: `Private download link expires in ${result.expiresInSeconds} seconds.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Signed Link Unavailable',
        description: err instanceof ApiError ? err.message : 'Unable to generate signed link.',
      });
    }
  };

  const resetFilters = () => {
    setFrom('');
    setTo('');
    setWardId('');
    setFinancialYear('');
    setQuarter('');
    setMonth('');
    setPropertyType('');
    setAssessmentStatus('');
    setPaymentStatus('');
    setSearch('');
  };

  const rows = reportQuery.data?.data ?? [];
  const reportMeta = reportQuery.data?.meta;
  const firstRow = rows[0];
  const columns = firstRow ? Object.keys(firstRow) : [];
  const jobs = (jobsQuery.data?.data ?? []).filter(
    (j) => Boolean(j && j.id && j.report_type && j.output_format),
  );

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Report Management Centre' },
      ]}
      headerActions={
        <Link to="/admin/analytics">
          <OutlineButton size="sm">Analytics Dashboard</OutlineButton>
        </Link>
      }
    >
      <div className="space-y-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="type-caption font-semibold tracking-widest text-[var(--color-emerald-primary)] uppercase">
              Enterprise Report Management Centre
            </p>
            <h1 className="type-h1 mt-1 text-[var(--color-text-primary)]">
              Reports, Exports &amp; Reconciliation
            </h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Generate 13 audited municipal reports in PDF, XLSX, CSV, or JSON with private storage
              archival and short-lived download access.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <LoadingButton
              size="sm"
              variant="outline"
              loading={downloading === 'csv'}
              onClick={() => void handleDirectDownload('csv')}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </LoadingButton>
            <LoadingButton
              size="sm"
              variant="outline"
              loading={downloading === 'xlsx'}
              onClick={() => void handleDirectDownload('xlsx')}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              Export XLSX
            </LoadingButton>
            <LoadingButton
              size="sm"
              loading={downloading === 'pdf'}
              onClick={() => void handleDirectDownload('pdf')}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export PDF
            </LoadingButton>
            <OutlineButton size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </OutlineButton>
          </div>
        </div>

        {/* 13-Report Catalog Selector Grid */}
        <section aria-label="Available Reports" className="print:hidden">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="type-h4 text-[var(--color-text-primary)]">
              Report Catalog ({catalog.length} Reports)
            </h2>
            <span className="type-caption text-[var(--color-text-muted)]">
              Click any report template to configure filters and generate
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {catalog.map((item) => {
              const isSelected = item.id === category;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`flex cursor-pointer flex-col justify-between gap-2 rounded-[var(--radius-lg)] border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-[var(--color-emerald-primary)] bg-[var(--color-emerald-muted)] shadow-[var(--shadow-emerald-glow)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {item.name}
                      </span>
                      {isSelected && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--color-emerald-primary)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--color-text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.supportedFormats.map((fmt) => (
                      <span
                        key={fmt}
                        className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)] uppercase"
                      >
                        {fmt}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Report Configuration & Filter Toolbar */}
        <PremiumCard interactive={false} className="space-y-4 print:hidden">
          <div className="flex flex-col gap-3 border-b border-[var(--color-border)] pb-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">{selectedMeta.name}</h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                {selectedMeta.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-32">
                <FilterDropdown
                  label="Export Format"
                  value={outputFormat}
                  onChange={(val) => setOutputFormat(val as ReportOutputFormat)}
                  options={[
                    { label: 'PDF', value: 'pdf' },
                    { label: 'XLSX', value: 'xlsx' },
                    { label: 'CSV', value: 'csv' },
                    { label: 'JSON', value: 'json' },
                  ]}
                />
              </div>
              <div className="pt-5">
                <PrimaryButton
                  size="sm"
                  loading={generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Generate Report
                </PrimaryButton>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            <FilterDropdown
              label="Report Category"
              value={category}
              onChange={(val) => setCategory(val as ReportCategory)}
              options={catalog.map((c) => ({ label: c.name, value: c.id }))}
            />
            <FilterDropdown
              label="Ward"
              value={wardId}
              onChange={setWardId}
              options={[
                { label: 'All Wards', value: '' },
                ...(wardsQuery.data ?? []).map((w) => ({
                  label: `${w.wardCode} — ${w.wardName}`,
                  value: w.wardId,
                })),
              ]}
            />
            <FilterDropdown
              label="Financial Year"
              value={financialYear}
              onChange={setFinancialYear}
              options={[
                { label: 'All Years', value: '' },
                { label: '2026-2027', value: '2026-2027' },
                { label: '2025-2026', value: '2025-2026' },
                { label: '2024-2025', value: '2024-2025' },
              ]}
            />
            <FilterDropdown
              label="Quarter"
              value={quarter}
              onChange={(val) => setQuarter(val as typeof quarter)}
              options={[
                { label: 'All Quarters', value: '' },
                { label: 'Q1 (Apr–Jun)', value: 'Q1' },
                { label: 'Q2 (Jul–Sep)', value: 'Q2' },
                { label: 'Q3 (Oct–Dec)', value: 'Q3' },
                { label: 'Q4 (Jan–Mar)', value: 'Q4' },
              ]}
            />
            <Input
              label="Month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <Input
              label="From"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <FilterDropdown
              label="Property Type"
              value={propertyType}
              onChange={(val) => setPropertyType(val as PropertyType | '')}
              options={[
                { label: 'All Property Types', value: '' },
                { label: 'Residential', value: 'residential' },
                { label: 'Commercial', value: 'commercial' },
                { label: 'Industrial', value: 'industrial' },
                { label: 'Mixed Use', value: 'mixed_use' },
                { label: 'Vacant Land', value: 'vacant_land' },
              ]}
            />
            <FilterDropdown
              label="Assessment Status"
              value={assessmentStatus}
              onChange={(val) => setAssessmentStatus(val as AssessmentStatus | '')}
              options={[
                { label: 'All Assessment Statuses', value: '' },
                { label: 'Unpaid', value: 'unpaid' },
                { label: 'Partially Paid', value: 'partially_paid' },
                { label: 'Paid', value: 'paid' },
                { label: 'Overdue', value: 'overdue' },
              ]}
            />
            <FilterDropdown
              label="Payment Status"
              value={paymentStatus}
              onChange={(val) => setPaymentStatus(val as PaymentStatus | '')}
              options={[
                { label: 'All Payment Statuses', value: '' },
                { label: 'Captured (Verified)', value: 'verified' },
                { label: 'Pending', value: 'pending' },
                { label: 'Failed', value: 'failed' },
                { label: 'Refunded', value: 'refunded' },
                { label: 'Partially Refunded', value: 'partially_refunded' },
              ]}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Filter report rows by property #, assessment #, citizen, or reference..."
              />
            </div>
            <OutlineButton size="sm" onClick={resetFilters}>
              Reset Filters
            </OutlineButton>
          </div>

          {/* Report Metadata & Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-[var(--color-text-secondary)]">
              <span>
                Records:{' '}
                <strong className="font-mono text-[var(--color-text-primary)]">
                  {reportMeta?.count ?? rows.length}
                </strong>
              </span>
              {reportMeta?.generatedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[var(--color-emerald-primary)]" />
                  Generated: {reportMeta.generatedAt} ({reportMeta.timezone ?? 'Asia/Kolkata'})
                </span>
              )}
            </div>
            {reportMeta?.summaryMetrics && reportMeta.summaryMetrics.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {reportMeta.summaryMetrics.map((m) => (
                  <span key={m.label} className="text-[var(--color-text-muted)]">
                    {m.label}:{' '}
                    <strong className="font-mono text-[var(--color-emerald-primary)]">
                      {m.value}
                    </strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        </PremiumCard>

        {/* Report Data Preview Table */}
        {reportQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : reportQuery.isError ? (
          <ErrorState
            title="Report generation failed"
            description="Could not run report query on backend."
            onRetry={() => void reportQuery.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No records match this report criteria"
            description="Adjust date, ward, or category filters to inspect matching records."
          />
        ) : (
          <div className="w-full overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                  {columns.map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase"
                    >
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {rows.slice(0, 100).map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.02]">
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="px-4 py-3 text-xs text-[var(--color-text-secondary)]"
                      >
                        {row[col] === null || row[col] === undefined ? '—' : String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 100 && (
              <div className="border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-2 text-xs text-[var(--color-text-muted)]">
                Showing first 100 of {rows.length} rows in browser preview. Export CSV, XLSX, or PDF
                to retrieve the complete dataset.
              </div>
            )}
          </div>
        )}

        {/* Report Download Management / History Section */}
        <PremiumCard interactive={false} className="space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="type-h4 text-[var(--color-text-primary)]">
                Report History &amp; Secure Downloads
              </h2>
              <p className="type-caption text-[var(--color-text-muted)]">
                Generated files are stored in private storage and expire automatically after the
                configured retention period.
              </p>
            </div>
            <OutlineButton size="sm" onClick={() => void jobsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </OutlineButton>
          </div>

          {jobsQuery.isLoading ? (
            <SkeletonLoader lines={4} />
          ) : jobs.length === 0 ? (
            <EmptyState
              title="No archived report jobs yet"
              description="Click Generate Report above to archive a PDF, XLSX, CSV, or JSON report."
            />
          ) : (
            <div className="w-full overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)]">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Report Name
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Format
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Generated By
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Generated Date
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Records
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {jobs.map((job) => {
                    const meta = catalog.find((c) => c.id === job.report_type);
                    const fileName =
                      job.file_name ?? `NIVARA-${job.report_type}.${job.output_format}`;
                    return (
                      <tr key={job.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3 text-xs font-medium text-[var(--color-text-primary)]">
                          {meta?.name ?? job.report_type}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--color-emerald-primary)] uppercase">
                          {job.output_format}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                          {job.requested_by_name ?? 'Administrator'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--color-text-secondary)]">
                          {new Date(job.created_at).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-secondary)]">
                          {job.record_count}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={job.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {job.status === 'completed' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={downloadingJobId === job.id}
                                  onClick={() => void handleSecureJobDownload(job.id, fileName)}
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                  Download
                                </Button>
                                <OutlineButton
                                  size="sm"
                                  onClick={() => void handleOpenSignedUrl(job.id)}
                                  aria-label={`Open signed URL for ${fileName}`}
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </OutlineButton>
                              </>
                            )}
                            <OutlineButton
                              size="sm"
                              onClick={() => deleteMutation.mutate(job.id)}
                              aria-label={`Delete report ${fileName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                            </OutlineButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PremiumCard>
      </div>
    </AdminLayout>
  );
}
