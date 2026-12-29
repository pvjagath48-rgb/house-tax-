import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Eye, Plus } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../../components/feedback/Alert';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService, type AssessmentPreviewResponse } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { TaxAssessment } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const PAGE_LIMIT = 15;

export function AdminAssessmentsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fyFilter, setFyFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [propertyId, setPropertyId] = useState('');
  const [financialYear, setFinancialYear] = useState('2026-2027');
  const [taxRuleId, setTaxRuleId] = useState('');
  const [applyRebate, setApplyRebate] = useState(true);
  const [applyPenalty, setApplyPenalty] = useState(false);
  const [previewResult, setPreviewResult] = useState<AssessmentPreviewResponse | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const assessmentsQuery = useQuery({
    queryKey: ['admin', 'assessments', { page, search, statusFilter, fyFilter }],
    queryFn: ({ signal }) =>
      adminService.listAssessments(
        {
          page,
          limit: PAGE_LIMIT,
          search,
          status: statusFilter || undefined,
          financialYear: fyFilter || undefined,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const approvedPropsQuery = useQuery({
    queryKey: ['admin', 'approved-properties-select'],
    queryFn: ({ signal }) =>
      adminService.listProperties({ page: 1, limit: 100, verificationStatus: 'approved' }, signal),
    enabled: createOpen,
  });

  const rulesQuery = useQuery({
    queryKey: ['admin', 'tax-rules'],
    queryFn: ({ signal }) => adminService.listTaxRules(signal),
    enabled: createOpen,
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'assessment-detail', selectedId],
    queryFn: ({ signal }) => adminService.getAssessment(selectedId!, signal),
    enabled: Boolean(selectedId),
  });

  const previewMutation = useMutation({
    mutationFn: () =>
      adminService.previewAssessment({
        propertyId,
        financialYear,
        taxRuleId: taxRuleId || undefined,
        applyRebate,
        applyPenalty,
      }),
    onSuccess: (res) => {
      setPreviewError(null);
      setPreviewResult(res);
    },
    onError: (err) => {
      setPreviewResult(null);
      setPreviewError(err instanceof ApiError ? err.message : 'Unable to preview assessment.');
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminService.generateAssessment({
        propertyId,
        financialYear,
        taxRuleId: taxRuleId || undefined,
        applyRebate,
        applyPenalty,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setCreateOpen(false);
      setPreviewResult(null);
      notify({
        tone: 'success',
        title: 'Assessment Generated',
        description: `${res.assessment.assessment_number} issued and citizen notified.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Assessment Generation Failed',
        description: err instanceof ApiError ? err.message : 'Could not create assessment.',
      });
    },
  });

  const rows = assessmentsQuery.data?.data ?? [];

  const columns: DataTableColumn<TaxAssessment>[] = [
    {
      key: 'assessment_number',
      header: 'Assessment #',
      render: (r) => <span className="font-mono text-sm font-medium">{r.assessment_number}</span>,
    },
    {
      key: 'financial_year',
      header: 'Financial Year',
      render: (r) => (
        <span className="text-xs text-[var(--color-text-secondary)]">{r.financial_year}</span>
      ),
    },
    {
      key: 'total_payable',
      header: 'Total Tax',
      render: (r) => (
        <span className="font-mono text-sm">{formatCurrency(Number(r.total_payable))}</span>
      ),
    },
    {
      key: 'outstanding_amount',
      header: 'Outstanding',
      render: (r) => (
        <span className="font-mono text-sm text-[var(--color-warning)]">
          {formatCurrency(Number(r.outstanding_amount))}
        </span>
      ),
    },
    {
      key: 'due_date',
      header: 'Due Date',
      render: (r) => <span className="text-xs">{r.due_date}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Breakdown',
      align: 'right',
      render: (r) => (
        <OutlineButton size="sm" onClick={() => setSelectedId(r.id)}>
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Inspect
        </OutlineButton>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Tax Assessments' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="type-h2 text-[var(--color-text-primary)]">Tax Assessment Management</h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Preview server-calculated property taxes from configured rules and issue official
              assessments to verified property owners.
            </p>
          </div>
          <PrimaryButton
            onClick={() => {
              setPreviewResult(null);
              setPreviewError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Generate Assessment
          </PrimaryButton>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <SearchInput
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search assessment #..."
          />
          <FilterDropdown
            label="Financial Year"
            value={fyFilter}
            onChange={(val) => {
              setFyFilter(val);
              setPage(1);
            }}
            options={[
              { label: 'All Financial Years', value: '' },
              { label: '2026-2027', value: '2026-2027' },
              { label: '2025-2026', value: '2025-2026' },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Unpaid', value: 'unpaid' },
              { label: 'Partially Paid', value: 'partially_paid' },
              { label: 'Paid', value: 'paid' },
              { label: 'Overdue', value: 'overdue' },
            ]}
          />
        </div>

        {assessmentsQuery.isError ? (
          <ErrorState
            title="Failed to load assessments"
            description="Could not retrieve assessment records."
            onRetry={() => void assessmentsQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              getRowKey={(r) => r.id}
              loading={assessmentsQuery.isLoading}
              emptyTitle="No assessments found"
              emptyDescription="Generate a new assessment for an approved property to begin billing."
            />
            <Pagination
              page={page}
              totalPages={Math.max(
                1,
                Math.ceil((assessmentsQuery.data?.meta?.total ?? 0) / PAGE_LIMIT),
              )}
              onPageChange={setPage}
            />
          </>
        )}

        {/* Assessment Detail Breakdown Modal */}
        <Modal
          open={Boolean(selectedId)}
          onClose={() => setSelectedId(null)}
          title={detailQuery.data?.assessment.assessment_number ?? 'Assessment Breakdown'}
          description="Immutable calculation snapshot preserved at time of issuance."
        >
          {detailQuery.isLoading || !detailQuery.data ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Loading calculation...</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 text-sm">
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">Financial Year</p>
                  <p className="font-medium">{detailQuery.data.assessment.financial_year}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">Rule Version</p>
                  <p className="font-mono">v{detailQuery.data.assessment.rule_version}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">Base Tax</p>
                  <p className="font-mono">
                    {formatCurrency(Number(detailQuery.data.assessment.base_tax))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">Total Payable</p>
                  <p className="font-mono text-[var(--color-emerald-primary)]">
                    {formatCurrency(Number(detailQuery.data.assessment.total_payable))}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {detailQuery.data.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-[var(--color-text-secondary)]">{item.label}</span>
                    <span className="font-mono">
                      {item.item_type === 'rebate' ? '-' : '+'}
                      {formatCurrency(Number(item.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Modal>

        {/* Generate Assessment Wizard Modal */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          size="lg"
          title="Generate Property Tax Assessment"
          description="Official calculation is computed strictly by the backend tax rule engine before saving."
        >
          <div className="space-y-4">
            <Select
              label="Approved Property"
              required
              value={propertyId}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setPreviewResult(null);
              }}
              options={[
                { label: 'Select an approved property...', value: '' },
                ...(approvedPropsQuery.data?.data ?? []).map((p) => ({
                  label: `${p.property_number} — ${p.address_line} (${p.property_type})`,
                  value: p.id,
                })),
              ]}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Financial Year"
                required
                value={financialYear}
                onChange={(e) => {
                  setFinancialYear(e.target.value);
                  setPreviewResult(null);
                }}
                placeholder="2026-2027"
              />
              <Select
                label="Tax Rule (Optional Override)"
                value={taxRuleId}
                onChange={(e) => {
                  setTaxRuleId(e.target.value);
                  setPreviewResult(null);
                }}
                options={[
                  { label: 'Auto-match effective active rule', value: '' },
                  ...(rulesQuery.data ?? [])
                    .filter((r) => r.is_active)
                    .map((r) => ({
                      label: `${r.rule_name} (v${r.version})`,
                      value: r.id,
                    })),
                ]}
              />
            </div>

            <div className="flex flex-wrap gap-6">
              <Checkbox
                label="Apply configured rebate"
                checked={applyRebate}
                onChange={(e) => {
                  setApplyRebate(e.target.checked);
                  setPreviewResult(null);
                }}
              />
              <Checkbox
                label="Apply configured penalty"
                checked={applyPenalty}
                onChange={(e) => {
                  setApplyPenalty(e.target.checked);
                  setPreviewResult(null);
                }}
              />
            </div>

            {previewError && (
              <Alert tone="error" title="Preview Failed" description={previewError} />
            )}

            {previewResult && (
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-surface-elevated)] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wider text-[var(--color-emerald-primary)] uppercase">
                    Backend Calculation Preview ({previewResult.rule.rule_name} v
                    {previewResult.rule.version})
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    Due {previewResult.dueDate}
                  </span>
                </div>
                <div className="divide-y divide-[var(--color-border)] text-sm">
                  {previewResult.calculation.items.map((item) => (
                    <div key={item.item_code} className="flex justify-between py-1.5">
                      <span className="text-[var(--color-text-secondary)]">{item.label}</span>
                      <span className="font-mono">
                        {item.item_type === 'rebate' ? '-' : '+'}
                        {formatCurrency(item.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 font-semibold">
                    <span>Total Tax Payable</span>
                    <span className="font-mono text-[var(--color-emerald-primary)]">
                      {formatCurrency(previewResult.calculation.totalPayable)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--color-border)] pt-4">
              <OutlineButton type="button" onClick={() => setCreateOpen(false)}>
                Cancel
              </OutlineButton>
              <LoadingButton
                type="button"
                variant="outline"
                disabled={!propertyId || !financialYear}
                loading={previewMutation.isPending}
                onClick={() => previewMutation.mutate()}
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Preview Server Calculation
              </LoadingButton>
              <LoadingButton
                type="button"
                disabled={!previewResult}
                loading={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                Confirm &amp; Issue Assessment
              </LoadingButton>
            </div>
          </div>
        </Modal>
      </div>
    </AdminLayout>
  );
}
