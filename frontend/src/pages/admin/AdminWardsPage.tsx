import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorState } from '../../components/feedback/EmptyState';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { WardAnalytics } from '../../types/portal';
import { formatCurrency, formatInteger } from '../../utils/formatters';

const wardSchema = z.object({
  code: z.string().trim().min(2, 'Ward code is required').max(24),
  name: z.string().trim().min(2, 'Ward name is required').max(120),
  zone: z.string().trim().min(2, 'Zone is required').max(80),
  isActive: z.boolean(),
});

type WardFormValues = z.infer<typeof wardSchema>;

export function AdminWardsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WardAnalytics | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WardAnalytics | null>(null);

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<WardFormValues>({
    resolver: zodResolver(wardSchema),
    defaultValues: { code: '', name: '', zone: '', isActive: true },
  });

  const deleteMutation = useMutation({
    mutationFn: (wardId: string) => adminService.deleteWard(wardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'wards'] });
      setDeleteTarget(null);
      notify({
        tone: 'success',
        title: 'Ward Deleted',
        description: 'Unreferenced ward removed from municipal registry.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Cannot Delete Ward',
        description:
          err instanceof ApiError
            ? err.message
            : 'Ward cannot be deleted while referenced by registered properties.',
      });
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset({ code: '', name: '', zone: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (ward: WardAnalytics) => {
    setEditing(ward);
    reset({ code: ward.wardCode, name: ward.wardName, zone: ward.zone, isActive: true });
    setModalOpen(true);
  };

  const onSubmit = async (values: WardFormValues) => {
    try {
      if (editing) {
        await adminService.updateWard(editing.wardId, values);
        notify({ tone: 'success', title: 'Ward Updated', description: `${values.name} updated.` });
      } else {
        await adminService.createWard(values);
        notify({ tone: 'success', title: 'Ward Created', description: `${values.name} added.` });
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'wards'] });
      setModalOpen(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Ward Save Failed',
        description: err instanceof ApiError ? err.message : 'Unable to save ward.',
      });
    }
  };

  const columns: DataTableColumn<WardAnalytics>[] = [
    {
      key: 'wardCode',
      header: 'Ward',
      render: (r) => (
        <div>
          <p className="font-mono text-sm font-semibold text-[var(--color-emerald-primary)]">
            {r.wardCode}
          </p>
          <p className="text-sm text-[var(--color-text-primary)]">{r.wardName}</p>
        </div>
      ),
    },
    {
      key: 'zone',
      header: 'Zone',
      render: (r) => <span className="text-xs text-[var(--color-text-secondary)]">{r.zone}</span>,
    },
    {
      key: 'propertyCount',
      header: 'Properties',
      render: (r) => <span className="font-mono text-sm">{formatInteger(r.propertyCount)}</span>,
    },
    {
      key: 'totalCollected',
      header: 'Collected',
      render: (r) => (
        <span className="font-mono text-sm text-[var(--color-success)]">
          {formatCurrency(r.totalCollected)}
        </span>
      ),
    },
    {
      key: 'outstandingDues',
      header: 'Outstanding',
      render: (r) => (
        <span className="font-mono text-sm text-[var(--color-warning)]">
          {formatCurrency(r.outstandingDues)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton size="sm" onClick={() => openEdit(r)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </OutlineButton>
          <OutlineButton
            size="sm"
            disabled={r.propertyCount > 0}
            title={
              r.propertyCount > 0
                ? 'Cannot delete ward referenced by existing properties'
                : 'Delete ward'
            }
            onClick={() => setDeleteTarget(r)}
            className="border-[var(--color-error)]/40 text-[var(--color-error)] hover:bg-[var(--color-error)]/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </OutlineButton>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Ward Management' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="type-h2 text-[var(--color-text-primary)]">
              Ward Management &amp; Revenue
            </h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Create and edit municipal wards and monitor ward-level property counts, collections,
              and dues. Wards referenced by existing properties cannot be deleted.
            </p>
          </div>
          <PrimaryButton onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Ward
          </PrimaryButton>
        </div>

        {wardsQuery.isError ? (
          <ErrorState
            title="Unable to load wards"
            description="Could not fetch municipal ward analytics."
            onRetry={() => void wardsQuery.refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={wardsQuery.data ?? []}
            getRowKey={(r) => r.wardId}
            loading={wardsQuery.isLoading}
            emptyTitle="No wards configured"
            emptyDescription="Create municipal wards to organize property registrations."
          />
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit Ward ${editing.wardCode}` : 'Create Municipal Ward'}
          description="Assign unique ward code, display name, and administrative zone."
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Input
              label="Ward Code"
              required
              placeholder="WARD-05"
              error={errors.code?.message}
              {...register('code')}
            />
            <Input
              label="Ward Name"
              required
              placeholder="Indiranagar Civic Division"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Zone"
              required
              placeholder="East Zone"
              error={errors.zone?.message}
              {...register('zone')}
            />
            <Checkbox
              label="Ward is active for new property registrations"
              checked={watch('isActive')}
              onChange={(e) => setValue('isActive', e.target.checked)}
            />
            <div className="flex justify-end gap-3 pt-2">
              <OutlineButton type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </OutlineButton>
              <LoadingButton type="submit" loading={isSubmitting}>
                {editing ? 'Update Ward' : 'Create Ward'}
              </LoadingButton>
            </div>
          </form>
        </Modal>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget) deleteMutation.mutate(deleteTarget.wardId);
          }}
          loading={deleteMutation.isPending}
          destructive
          confirmLabel="Delete Ward"
          title={`Delete ${deleteTarget?.wardCode ?? 'Ward'}?`}
          description="This action permanently deletes the ward record. Deletion is blocked by backend integrity checks if any properties reference this ward."
        />
      </div>
    </AdminLayout>
  );
}
