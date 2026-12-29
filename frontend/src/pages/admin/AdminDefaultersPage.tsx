import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { BellRing } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '../../components/feedback/EmptyState';
import { LoadingButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { DefaulterRecord } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const PAGE_LIMIT = 15;

export function AdminDefaultersPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [wardId, setWardId] = useState('');
  const [financialYear, setFinancialYear] = useState('');
  const [minOutstanding, setMinOutstanding] = useState('');
  const [minOverdueDays, setMinOverdueDays] = useState('');
  const [remindingId, setRemindingId] = useState<string | null>(null);

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const defaultersQuery = useQuery({
    queryKey: [
      'admin',
      'defaulters',
      { page, search, wardId, financialYear, minOutstanding, minOverdueDays },
    ],
    queryFn: ({ signal }) =>
      adminService.listDefaulters(
        {
          page,
          limit: PAGE_LIMIT,
          search,
          wardId,
          financialYear,
          minOutstanding,
          minOverdueDays,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const remindMutation = useMutation({
    mutationFn: (assessmentId: string) => adminService.remindDefaulter(assessmentId),
    onMutate: (id) => setRemindingId(id),
    onSuccess: () => {
      notify({
        tone: 'success',
        title: 'Reminder Dispatched',
        description: 'Official payment due notification sent to property owner.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Reminder Failed',
        description: err instanceof ApiError ? err.message : 'Unable to send payment reminder.',
      });
    },
    onSettled: () => setRemindingId(null),
  });

  const columns: DataTableColumn<DefaulterRecord>[] = [
    {
      key: 'citizen',
      header: 'Citizen & Property',
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">{r.citizen_name}</p>
          <p className="font-mono text-xs text-[var(--color-text-muted)]">
            {r.property_number} · {r.ward_name}
          </p>
        </div>
      ),
    },
    {
      key: 'tax',
      header: 'Tax / Paid',
      render: (r) => (
        <div className="font-mono text-xs">
          <p>Original: {formatCurrency(r.total_payable)}</p>
          <p className="text-[var(--color-text-muted)]">Paid: {formatCurrency(r.amount_paid)}</p>
        </div>
      ),
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      render: (r) => (
        <span className="font-mono text-sm font-semibold text-[var(--color-error)]">
          {formatCurrency(r.outstanding_amount)}
        </span>
      ),
    },
    {
      key: 'due_date',
      header: 'Due Date & Overdue',
      render: (r) => (
        <div className="text-xs">
          <p>{r.due_date}</p>
          <p className="font-semibold text-[var(--color-warning)]">{r.overdue_days} days overdue</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Notice',
      align: 'right',
      render: (r) => (
        <LoadingButton
          size="sm"
          variant="outline"
          loading={remindingId === r.assessment_id}
          onClick={() => remindMutation.mutate(r.assessment_id)}
        >
          <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
          Send Reminder
        </LoadingButton>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Defaulters' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">
            Overdue Assessments &amp; Defaulters
          </h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Computed strictly from non-cancelled assessments with remaining dues past configured due
            dates.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          <SearchInput
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Citizen or property #..."
          />
          <FilterDropdown
            label="Ward"
            value={wardId}
            onChange={(val) => {
              setWardId(val);
              setPage(1);
            }}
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
            onChange={(val) => {
              setFinancialYear(val);
              setPage(1);
            }}
            options={[
              { label: 'All Years', value: '' },
              { label: '2026-2027', value: '2026-2027' },
              { label: '2025-2026', value: '2025-2026' },
            ]}
          />
          <Input
            label="Min Outstanding (INR)"
            type="number"
            min={0}
            value={minOutstanding}
            onChange={(e) => {
              setMinOutstanding(e.target.value);
              setPage(1);
            }}
            placeholder="0"
          />
          <Input
            label="Min Overdue Days"
            type="number"
            min={0}
            value={minOverdueDays}
            onChange={(e) => {
              setMinOverdueDays(e.target.value);
              setPage(1);
            }}
            placeholder="0"
          />
        </div>

        {defaultersQuery.isError ? (
          <ErrorState
            title="Unable to query defaulters"
            description="Could not retrieve overdue assessments."
            onRetry={() => void defaultersQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={defaultersQuery.data?.data ?? []}
              getRowKey={(r) => r.assessment_id}
              loading={defaultersQuery.isLoading}
              emptyTitle="No overdue accounts"
              emptyDescription="No non-cancelled assessments currently exceed their configured due dates."
            />
            <Pagination
              page={page}
              totalPages={Math.max(
                1,
                Math.ceil((defaultersQuery.data?.meta?.total ?? 0) / PAGE_LIMIT),
              )}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
