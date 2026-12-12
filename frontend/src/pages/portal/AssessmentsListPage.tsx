import { useQuery } from '@tanstack/react-query';
import { FileCheck2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Pagination } from '../../components/ui/Pagination';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { assessmentService } from '../../services/assessment.service';
import { propertyService } from '../../services/property.service';
import type { TaxAssessment } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const PAGE_SIZE = 10;

function getFinancialYearOptions(): Array<{ label: string; value: string }> {
  const currentYear = new Date().getFullYear();
  const currentFinancialYearStart = new Date().getMonth() >= 3 ? currentYear : currentYear - 1;

  return Array.from({ length: 7 }, (_, index) => currentFinancialYearStart - 3 + index).map(
    (startYear) => ({
      label: `FY ${startYear}-${startYear + 1}`,
      value: `${startYear}-${startYear + 1}`,
    }),
  );
}

export function AssessmentsListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [propertyFilter, setPropertyFilter] = useState(searchParams.get('propertyId') ?? '');
  const [yearFilter, setYearFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const assessmentsQuery = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: ({ signal }) => assessmentService.list(1, 100, signal),
  });

  const propertiesQuery = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: ({ signal }) => propertyService.list(1, 100, signal),
  });

  const properties = useMemo(
    () => propertiesQuery.data?.items ?? [],
    [propertiesQuery.data?.items],
  );
  const assessments = useMemo(
    () => assessmentsQuery.data?.items ?? [],
    [assessmentsQuery.data?.items],
  );
  const propertyMap = useMemo(() => new Map(properties.map((p) => [p.id, p])), [properties]);

  const yearOptions = useMemo(() => {
    const years = new Set(getFinancialYearOptions().map((option) => option.value));
    assessments.forEach((assessment) => years.add(assessment.financial_year));
    return Array.from(years)
      .sort((a, b) => b.localeCompare(a))
      .map((year) => ({ label: `FY ${year}`, value: year }));
  }, [assessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (propertyFilter && a.property_id !== propertyFilter) return false;
      if (yearFilter && a.financial_year !== yearFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      return true;
    });
  }, [assessments, propertyFilter, yearFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns: ReadonlyArray<DataTableColumn<TaxAssessment>> = [
    {
      key: 'fy',
      header: 'Financial Year',
      render: (r) => (
        <span className="font-medium text-[var(--color-text-primary)]">{r.financial_year}</span>
      ),
    },
    {
      key: 'property',
      header: 'Property',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--color-emerald-primary)]">
          {propertyMap.get(r.property_id)?.property_number ?? r.assessment_number}
        </span>
      ),
    },
    {
      key: 'taxable',
      header: 'Assessed Value',
      render: (r) => formatCurrency(Number(r.taxable_value)),
    },
    { key: 'base', header: 'Base Tax', render: (r) => formatCurrency(Number(r.base_tax)) },
    { key: 'rebate', header: 'Discount', render: (r) => formatCurrency(Number(r.rebate_amount)) },
    { key: 'penalty', header: 'Penalty', render: (r) => formatCurrency(Number(r.penalty_amount)) },
    { key: 'total', header: 'Total Tax', render: (r) => formatCurrency(Number(r.total_payable)) },
    { key: 'paid', header: 'Paid', render: (r) => formatCurrency(Number(r.amount_paid)) },
    {
      key: 'outstanding',
      header: 'Outstanding',
      render: (r) => (
        <span className="font-semibold text-[var(--color-warning)]">
          {formatCurrency(Number(r.outstanding_amount))}
        </span>
      ),
    },
    { key: 'due', header: 'Due Date', render: (r) => r.due_date },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton size="sm" onClick={() => navigate(`/assessments/${r.id}`)}>
            Breakdown
          </OutlineButton>
          {Number(r.outstanding_amount) > 0 && r.status !== 'cancelled' && (
            <PrimaryButton size="sm" onClick={() => navigate(`/payments?assessmentId=${r.id}`)}>
              Pay
            </PrimaryButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'Tax Assessments' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h1 text-[var(--color-text-primary)]">Tax Assessments</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Authoritative server-calculated property tax bills and component breakdowns.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FilterDropdown
            value={yearFilter}
            onChange={(v) => {
              setYearFilter(v);
              setPage(1);
            }}
            placeholder="All financial years"
            options={yearOptions}
          />
          <FilterDropdown
            value={propertyFilter}
            onChange={(v) => {
              setPropertyFilter(v);
              setPage(1);
            }}
            placeholder="All properties"
            options={properties.map((p) => ({
              label: `${p.property_number} — ${p.property_name || p.address_line}`,
              value: p.id,
            }))}
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            placeholder="All assessment statuses"
            options={[
              { label: 'Unpaid', value: 'unpaid' },
              { label: 'Partially Paid', value: 'partially_paid' },
              { label: 'Paid', value: 'paid' },
              { label: 'Overdue', value: 'overdue' },
            ]}
          />
        </div>

        {assessmentsQuery.isError ? (
          <ErrorState
            title="Could not load tax assessments"
            onRetry={() => void assessmentsQuery.refetch()}
          />
        ) : paged.length === 0 && !assessmentsQuery.isLoading ? (
          <EmptyState
            title="No Tax Assessments Found"
            description="No tax assessments match your selected filters."
            icon={<FileCheck2 className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <DataTable
            columns={columns}
            data={paged}
            loading={assessmentsQuery.isLoading}
            getRowKey={(r) => r.id}
          />
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </CitizenLayout>
  );
}
