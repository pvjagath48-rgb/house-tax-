import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import type { Property, PropertyType, VerificationStatus } from '../../types/portal';
import { formatInteger } from '../../utils/formatters';

const PAGE_LIMIT = 15;

export function AdminPropertiesPage() {
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [wardId, setWardId] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType | ''>('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | ''>('');
  const [sortKey, setSortKey] = useState('created_at');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const propsQuery = useQuery({
    queryKey: ['admin', 'properties', { page, search, wardId, propertyType, verificationStatus }],
    queryFn: ({ signal }) =>
      adminService.listProperties(
        {
          page,
          limit: PAGE_LIMIT,
          search,
          wardId,
          propertyType,
          verificationStatus,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const wardNameById = new Map(
    (wardsQuery.data ?? []).map((w) => [w.wardId, `${w.wardCode} — ${w.wardName}`]),
  );

  const rawItems = propsQuery.data?.data ?? [];
  const items = [...rawItems].sort((a, b) => {
    const av = String((a as unknown as Record<string, unknown>)[sortKey] ?? '');
    const bv = String((b as unknown as Record<string, unknown>)[sortKey] ?? '');
    return sortDirection === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
  });

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const columns: DataTableColumn<Property>[] = [
    {
      key: 'property_number',
      header: 'Property #',
      sortable: true,
      render: (r) => (
        <Link
          to={`/admin/properties/${r.id}`}
          className="font-mono text-sm font-medium text-[var(--color-emerald-primary)] hover:underline"
        >
          {r.property_number}
        </Link>
      ),
    },
    {
      key: 'address_line',
      header: 'Address & Ward',
      render: (r) => (
        <div>
          <p className="text-sm text-[var(--color-text-primary)]">{r.address_line}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {wardNameById.get(r.ward_id) ?? 'Assigned Ward'} · {r.city}
          </p>
        </div>
      ),
    },
    {
      key: 'property_type',
      header: 'Category',
      sortable: true,
      render: (r) => (
        <span className="text-xs capitalize text-[var(--color-text-secondary)]">
          {r.property_type.replace('_', ' ')} ({r.usage_category.replace('_', ' ')})
        </span>
      ),
    },
    {
      key: 'built_up_area_sqft',
      header: 'Built-up Area',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--color-text-secondary)]">
          {formatInteger(Number(r.built_up_area_sqft))} sq.ft
        </span>
      ),
    },
    {
      key: 'verification_status',
      header: 'Verification',
      sortable: true,
      render: (r) => <StatusBadge status={r.verification_status} />,
    },
    {
      key: 'actions',
      header: 'Inspect',
      align: 'right',
      render: (r) => (
        <Link to={`/admin/properties/${r.id}`}>
          <OutlineButton size="sm">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Details
          </OutlineButton>
        </Link>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Properties' }]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="type-h2 text-[var(--color-text-primary)]">Property Registry</h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Filter properties by ward, category, and verification stage across the municipality.
            </p>
          </div>
          <Link to="/admin/verification">
            <OutlineButton size="sm">Open Verification Centre</OutlineButton>
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <SearchInput
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search property # or address..."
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
            label="Property Type"
            value={propertyType}
            onChange={(val) => {
              setPropertyType(val as PropertyType | '');
              setPage(1);
            }}
            options={[
              { label: 'All Categories', value: '' },
              { label: 'Residential', value: 'residential' },
              { label: 'Commercial', value: 'commercial' },
              { label: 'Industrial', value: 'industrial' },
              { label: 'Mixed Use', value: 'mixed_use' },
              { label: 'Vacant Land', value: 'vacant_land' },
            ]}
          />
          <FilterDropdown
            label="Verification Status"
            value={verificationStatus}
            onChange={(val) => {
              setVerificationStatus(val as VerificationStatus | '');
              setPage(1);
            }}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Pending', value: 'pending' },
              { label: 'Approved', value: 'approved' },
              { label: 'Rejected', value: 'rejected' },
            ]}
          />
        </div>

        {propsQuery.isError ? (
          <ErrorState
            title="Unable to load properties"
            description="Could not retrieve municipal property records."
            onRetry={() => void propsQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={items}
              getRowKey={(r) => r.id}
              loading={propsQuery.isLoading}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={handleSort}
              emptyTitle="No properties match filters"
              emptyDescription="Clear active filters or wait for new citizen submissions."
            />
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil((propsQuery.data?.meta?.total ?? 0) / PAGE_LIMIT))}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
