import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import type { UserProfile } from '../../types/portal';

const PAGE_LIMIT = 15;

export function AdminCitizensPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [wardId, setWardId] = useState('');
  const [accountStatus, setAccountStatus] = useState('');

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const citizensQuery = useQuery({
    queryKey: ['admin', 'citizens', { page, search, wardId, accountStatus }],
    queryFn: ({ signal }) =>
      adminService.listCitizens(
        { page, limit: PAGE_LIMIT, search, wardId, isActive: accountStatus },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<UserProfile>[] = [
    {
      key: 'full_name',
      header: 'Citizen Name',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">{row.full_name}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => (
        <span className="text-sm text-[var(--color-text-secondary)]">{row.phone ?? '—'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'created_at',
      header: 'Registered',
      render: (row) => (
        <span className="text-xs text-[var(--color-text-secondary)]">
          {new Date(row.created_at).toLocaleDateString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Link to={`/admin/citizens/${row.id}`}>
          <OutlineButton size="sm">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View Profile
          </OutlineButton>
        </Link>
      ),
    },
  ];

  const items = citizensQuery.data?.data ?? [];
  const total = citizensQuery.data?.meta?.total ?? 0;

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Citizens' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">Citizen Management</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Search registered citizens, inspect property ownership portfolios, and manage account
            access.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <SearchInput
              value={search}
              onValueChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search by citizen name, email, or phone..."
            />
          </div>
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
            label="Account Status"
            value={accountStatus}
            onChange={(val) => {
              setAccountStatus(val);
              setPage(1);
            }}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Active', value: 'true' },
              { label: 'Deactivated', value: 'false' },
            ]}
          />
        </div>

        {citizensQuery.isError ? (
          <ErrorState
            title="Failed to load citizens"
            description="Could not fetch citizen accounts from backend."
            onRetry={() => void citizensQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={items}
              getRowKey={(r) => r.id}
              loading={citizensQuery.isLoading}
              emptyTitle="No matching citizens"
              emptyDescription="Adjust your search query or filters to view citizen records."
            />
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(total / PAGE_LIMIT))}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
