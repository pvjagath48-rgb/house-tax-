import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Edit3, Eye, FileText, LayoutGrid, List, PlusCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import {
  LoadingButton,
  OutlineButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { profileService } from '../../services/profile.service';
import { propertyService } from '../../services/property.service';
import type { Property } from '../../types/portal';

const PAGE_SIZE = 6;

export function PropertiesListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'area' | 'number'>('newest');
  const [page, setPage] = useState(1);

  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPostal, setEditPostal] = useState('');
  const [editName, setEditName] = useState('');

  const propertiesQuery = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: ({ signal }) => propertyService.list(1, 100, signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['public-wards'],
    queryFn: ({ signal }) => profileService.listWards(signal),
  });

  const wardNameMap = useMemo(
    () => new Map((wardsQuery.data ?? []).map((w) => [w.id, `${w.code} — ${w.name}`])),
    [wardsQuery.data],
  );

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      propertyName?: string;
      addressLine: string;
      city: string;
      postalCode: string;
    }) =>
      propertyService.update(payload.id, {
        propertyName: payload.propertyName || undefined,
        addressLine: payload.addressLine,
        city: payload.city,
        postalCode: payload.postalCode,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['citizen-properties'] });
      notify({ tone: 'success', title: 'Property Updated' });
      setEditingProperty(null);
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Update Failed',
        description: err instanceof ApiError ? err.message : 'Unable to update property',
      });
    },
  });

  const filtered = useMemo(() => {
    const items = propertiesQuery.data?.items ?? [];
    const matching = items.filter((p) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        p.property_number.toLowerCase().includes(q) ||
        (p.property_name ?? '').toLowerCase().includes(q) ||
        p.address_line.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q);
      const matchesType = !typeFilter || p.property_type === typeFilter;
      const matchesStatus = !statusFilter || p.verification_status === statusFilter;
      return matchesSearch && matchesType && matchesStatus;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'area') return Number(b.built_up_area_sqft) - Number(a.built_up_area_sqft);
      if (sortBy === 'number') return a.property_number.localeCompare(b.property_number);
      return b.created_at.localeCompare(a.created_at);
    });
  }, [propertiesQuery.data?.items, search, typeFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openEditModal = (prop: Property) => {
    setEditingProperty(prop);
    setEditName(prop.property_name ?? '');
    setEditAddress(prop.address_line);
    setEditCity(prop.city);
    setEditPostal(prop.postal_code);
  };

  const columns: ReadonlyArray<DataTableColumn<Property>> = [
    {
      key: 'property_number',
      header: 'Property No.',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--color-emerald-primary)]">
          {r.property_number}
        </span>
      ),
    },
    {
      key: 'address_line',
      header: 'Property & Address',
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">
            {r.property_name || r.address_line}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {r.address_line}, {r.city}
          </p>
        </div>
      ),
    },
    {
      key: 'property_type',
      header: 'Type',
      render: (r) => <span className="capitalize">{r.property_type.replace('_', ' ')}</span>,
    },
    {
      key: 'ward',
      header: 'Ward',
      render: (r) => wardNameMap.get(r.ward_id) ?? 'Ward',
    },
    {
      key: 'area',
      header: 'Built-up Area',
      render: (r) => `${r.built_up_area_sqft} sq.ft`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.verification_status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton size="sm" onClick={() => navigate(`/properties/${r.id}`)}>
            Details
          </OutlineButton>
          <SecondaryButton size="sm" onClick={() => openEditModal(r)}>
            Edit
          </SecondaryButton>
        </div>
      ),
    },
  ];

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'My Properties' }]}
      headerActions={
        <PrimaryButton
          size="sm"
          leftIcon={<PlusCircle className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate('/properties/register')}
        >
          Register Property
        </PrimaryButton>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="type-h1 text-[var(--color-text-primary)]">My Properties</h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Manage registered properties, upload verification documents, and track approvals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OutlineButton
              size="sm"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              leftIcon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />}
            >
              Grid
            </OutlineButton>
            <OutlineButton
              size="sm"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              leftIcon={<List className="h-4 w-4" aria-hidden="true" />}
            >
              List
            </OutlineButton>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <SearchInput
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search number, address, city..."
          />
          <FilterDropdown
            value={typeFilter}
            onChange={(v) => {
              setTypeFilter(v);
              setPage(1);
            }}
            placeholder="All property types"
            options={[
              { label: 'Residential', value: 'residential' },
              { label: 'Commercial', value: 'commercial' },
              { label: 'Industrial', value: 'industrial' },
              { label: 'Mixed Use', value: 'mixed_use' },
              { label: 'Vacant Land', value: 'vacant_land' },
            ]}
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            placeholder="All verification statuses"
            options={[
              { label: 'Approved', value: 'approved' },
              { label: 'Pending', value: 'pending' },
              { label: 'Rejected', value: 'rejected' },
            ]}
          />
          <Select
            aria-label="Sort properties"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'area' | 'number')}
            options={[
              { label: 'Sort: Newest First', value: 'newest' },
              { label: 'Sort: Largest Area', value: 'area' },
              { label: 'Sort: Property Number', value: 'number' },
            ]}
          />
        </div>

        {propertiesQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <PremiumCard key={idx} interactive={false}>
                <SkeletonLoader lines={4} />
              </PremiumCard>
            ))}
          </div>
        ) : propertiesQuery.isError ? (
          <ErrorState
            title="Could not load properties"
            onRetry={() => void propertiesQuery.refetch()}
          />
        ) : paged.length === 0 ? (
          <EmptyState
            title="No Matching Properties"
            description="Register a property or adjust your search and filter criteria."
            icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
            action={
              <PrimaryButton size="sm" onClick={() => navigate('/properties/register')}>
                Register Property
              </PrimaryButton>
            }
          />
        ) : viewMode === 'list' ? (
          <DataTable columns={columns} data={paged} getRowKey={(r) => r.id} />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {paged.map((prop) => (
              <PremiumCard key={prop.id} className="flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
                      {prop.property_number}
                    </span>
                    <StatusBadge status={prop.verification_status} />
                  </div>
                  <div>
                    <h2 className="type-h4 text-[var(--color-text-primary)]">
                      {prop.property_name || prop.address_line}
                    </h2>
                    <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                      {prop.address_line}, {prop.city} {prop.postal_code}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 border-t border-[var(--color-border)] pt-3 text-xs">
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Type</dt>
                      <dd className="mt-0.5 font-medium text-[var(--color-text-primary)] capitalize">
                        {prop.property_type.replace('_', ' ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Ward</dt>
                      <dd className="mt-0.5 truncate font-medium text-[var(--color-text-primary)]">
                        {wardNameMap.get(prop.ward_id) ?? 'Assigned Ward'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Built-up Area</dt>
                      <dd className="mt-0.5 font-medium text-[var(--color-text-primary)]">
                        {prop.built_up_area_sqft} sq.ft
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Registered</dt>
                      <dd className="mt-0.5 font-medium text-[var(--color-text-primary)]">
                        {new Date(prop.created_at).toLocaleDateString()}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-[var(--color-border)] pt-4">
                  <PrimaryButton
                    size="sm"
                    leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => navigate(`/properties/${prop.id}`)}
                  >
                    Details
                  </PrimaryButton>
                  <OutlineButton
                    size="sm"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => openEditModal(prop)}
                  >
                    Edit Info
                  </OutlineButton>
                  <SecondaryButton
                    size="sm"
                    leftIcon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => navigate(`/properties/${prop.id}#documents`)}
                  >
                    Documents
                  </SecondaryButton>
                  <SecondaryButton
                    size="sm"
                    onClick={() => navigate(`/assessments?propertyId=${prop.id}`)}
                  >
                    Assessments
                  </SecondaryButton>
                </div>
              </PremiumCard>
            ))}
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      <Modal
        open={Boolean(editingProperty)}
        onClose={() => setEditingProperty(null)}
        title="Edit Permitted Property Info"
        description="Update property label or address metadata."
        footer={
          <>
            <OutlineButton onClick={() => setEditingProperty(null)}>Cancel</OutlineButton>
            <LoadingButton
              loading={updateMutation.isPending}
              loadingText="Saving..."
              onClick={() => {
                if (!editingProperty) return;
                updateMutation.mutate({
                  id: editingProperty.id,
                  propertyName: editName,
                  addressLine: editAddress,
                  city: editCity,
                  postalCode: editPostal,
                });
              }}
            >
              Save Changes
            </LoadingButton>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Property Name (Optional)"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
          <Input
            label="Address Line"
            required
            value={editAddress}
            onChange={(e) => setEditAddress(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="City"
              required
              value={editCity}
              onChange={(e) => setEditCity(e.target.value)}
            />
            <Input
              label="Postal Code"
              required
              value={editPostal}
              onChange={(e) => setEditPostal(e.target.value)}
            />
          </div>
        </div>
      </Modal>
    </CitizenLayout>
  );
}
