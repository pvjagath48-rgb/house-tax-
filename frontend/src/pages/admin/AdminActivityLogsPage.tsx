import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorState } from '../../components/feedback/EmptyState';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import type { AdminActivityLog } from '../../types/portal';

const PAGE_LIMIT = 20;

export function AdminActivityLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const logsQuery = useQuery({
    queryKey: ['admin', 'activity-logs', { page, search, action, from, to }],
    queryFn: ({ signal }) =>
      adminService.getActivityLogs({ page, limit: PAGE_LIMIT, search, action, from, to }, signal),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminActivityLog>[] = [
    {
      key: 'actor',
      header: 'Administrator',
      render: (r) => (
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {r.actor_name ?? 'Administrator'}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">{r.actor_email ?? r.actor_id}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => (
        <span className="rounded bg-[var(--color-emerald-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
          {r.action}
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (r) => (
        <div>
          <p className="text-xs capitalize text-[var(--color-text-primary)]">
            {r.entity_type.replace(/_/g, ' ')}
          </p>
          <p className="font-mono text-[10px] text-[var(--color-text-muted)]">{r.entity_id}</p>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Description / Details',
      render: (r) => (
        <span className="line-clamp-2 max-w-xs font-mono text-xs text-[var(--color-text-secondary)]">
          {Object.keys(r.details ?? {}).length > 0 ? JSON.stringify(r.details) : 'Recorded event'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (r) => (
        <span className="text-xs text-[var(--color-text-secondary)]">
          {new Date(r.created_at).toLocaleString('en-IN')}
        </span>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Activity Logs' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">Admin Activity Audit Trail</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Immutable read-only security log generated automatically by trusted server-side
            administrative operations.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <SearchInput
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search action, entity, details..."
          />
          <FilterDropdown
            label="Action"
            value={action}
            onChange={(val) => {
              setAction(val);
              setPage(1);
            }}
            options={[
              { label: 'All Actions', value: '' },
              { label: 'property.approve', value: 'property.approve' },
              { label: 'property.reject', value: 'property.reject' },
              { label: 'tax_rule.create', value: 'tax_rule.create' },
              { label: 'tax_rule.update', value: 'tax_rule.update' },
              { label: 'assessment.generate', value: 'assessment.generate' },
              { label: 'ward.create', value: 'ward.create' },
              { label: 'citizen.status_update', value: 'citizen.status_update' },
              { label: 'settings.update', value: 'settings.update' },
              { label: 'user.role_update', value: 'user.role_update' },
            ]}
          />
          <Input
            label="From"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label="To"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {logsQuery.isError ? (
          <ErrorState
            title="Unable to load audit logs"
            description="Could not query administrative activity logs."
            onRetry={() => void logsQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={logsQuery.data?.data ?? []}
              getRowKey={(r) => r.id}
              loading={logsQuery.isLoading}
              emptyTitle="No activity entries match criteria"
              emptyDescription="Audit records appear whenever administrative changes occur."
            />
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil((logsQuery.data?.meta?.total ?? 0) / PAGE_LIMIT))}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
