import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '../../components/feedback/Alert';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService, type TaxRuleInput } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { PropertyType, TaxRule } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const taxRuleFormSchema = z.object({
  ruleName: z.string().trim().min(3, 'Rule name is required').max(120),
  wardId: z.string().optional(),
  propertyType: z.enum(['residential', 'commercial', 'industrial', 'mixed_use', 'vacant_land']),
  usageCategory: z.enum(['self_occupied', 'rented', 'commercial', 'institutional']),
  calculationMethod: z.enum(['area_rate', 'fixed_flat', 'hybrid']),
  baseRatePerSqft: z.coerce.number().min(0).max(100_000),
  landRatePerSqft: z.coerce.number().min(0).max(100_000),
  fixedCharge: z.coerce.number().min(0).max(10_000_000),
  rebatePercent: z.coerce.number().min(0).max(100),
  penaltyPercent: z.coerce.number().min(0).max(100),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  effectiveTo: z.string().optional(),
  dueDateDays: z.coerce.number().int().min(1).max(365),
});

type TaxRuleFormValues = z.infer<typeof taxRuleFormSchema>;

export function AdminTaxRulesPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<PropertyType | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TaxRule | null>(null);

  const rulesQuery = useQuery({
    queryKey: ['admin', 'tax-rules'],
    queryFn: ({ signal }) => adminService.listTaxRules(signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaxRuleFormValues>({
    resolver: zodResolver(taxRuleFormSchema),
    defaultValues: {
      ruleName: '',
      wardId: '',
      propertyType: 'residential',
      usageCategory: 'self_occupied',
      calculationMethod: 'area_rate',
      baseRatePerSqft: 0,
      landRatePerSqft: 0,
      fixedCharge: 0,
      rebatePercent: 0,
      penaltyPercent: 0,
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      dueDateDays: 90,
    },
  });

  const openCreateModal = () => {
    setEditingRule(null);
    reset({
      ruleName: '',
      wardId: '',
      propertyType: 'residential',
      usageCategory: 'self_occupied',
      calculationMethod: 'area_rate',
      baseRatePerSqft: 0,
      landRatePerSqft: 0,
      fixedCharge: 0,
      rebatePercent: 0,
      penaltyPercent: 0,
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      dueDateDays: 90,
    });
    setModalOpen(true);
  };

  const openEditModal = (rule: TaxRule) => {
    setEditingRule(rule);
    reset({
      ruleName: rule.rule_name,
      wardId: rule.ward_id ?? '',
      propertyType: rule.property_type,
      usageCategory: rule.usage_category,
      calculationMethod: rule.calculation_method,
      baseRatePerSqft: Number(rule.base_rate_per_sqft),
      landRatePerSqft: Number(rule.land_rate_per_sqft),
      fixedCharge: Number(rule.fixed_charge),
      rebatePercent: Number(rule.rebate_percent),
      penaltyPercent: Number(rule.penalty_percent),
      effectiveFrom: rule.effective_from,
      effectiveTo: rule.effective_to ?? '',
      dueDateDays: Number(rule.due_date_days),
    });
    setModalOpen(true);
  };

  const toggleMutation = useMutation({
    mutationFn: (rule: TaxRule) =>
      rule.is_active
        ? adminService.deactivateTaxRule(rule.id)
        : adminService.activateTaxRule(rule.id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tax-rules'] });
      notify({
        tone: 'success',
        title: updated.is_active ? 'Tax Rule Activated' : 'Tax Rule Deactivated',
        description: `${updated.rule_name} (v${updated.version}) is now ${updated.is_active ? 'active' : 'inactive'}.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Status Change Failed',
        description: err instanceof ApiError ? err.message : 'Unable to update rule state.',
      });
    },
  });

  const onSubmit = async (values: TaxRuleFormValues) => {
    const payload: TaxRuleInput = {
      ruleName: values.ruleName,
      wardId: values.wardId ? values.wardId : null,
      propertyType: values.propertyType,
      usageCategory: values.usageCategory,
      calculationMethod: values.calculationMethod,
      baseRatePerSqft: values.baseRatePerSqft,
      landRatePerSqft: values.landRatePerSqft,
      fixedCharge: values.fixedCharge,
      rebatePercent: values.rebatePercent,
      penaltyPercent: values.penaltyPercent,
      effectiveFrom: values.effectiveFrom,
      effectiveTo: values.effectiveTo ? values.effectiveTo : null,
      dueDateDays: values.dueDateDays,
    };

    try {
      if (editingRule) {
        const updated = await adminService.updateTaxRule(editingRule.id, payload);
        notify({
          tone: 'success',
          title: 'Tax Rule Updated',
          description: `${updated.rule_name} incremented to v${updated.version}. Historical assessments retain original snapshots.`,
        });
      } else {
        const created = await adminService.createTaxRule(payload);
        notify({
          tone: 'success',
          title: 'Tax Rule Configured',
          description: `${created.rule_name} (v${created.version}) saved.`,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tax-rules'] });
      setModalOpen(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Rule Save Failed',
        description: err instanceof ApiError ? err.message : 'Unable to save tax rule.',
      });
    }
  };

  const rules = (rulesQuery.data ?? []).filter((r) =>
    propertyTypeFilter ? r.property_type === propertyTypeFilter : true,
  );

  const columns: DataTableColumn<TaxRule>[] = [
    {
      key: 'rule_name',
      header: 'Rule Name & Version',
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">{r.rule_name}</p>
          <p className="font-mono text-xs text-[var(--color-text-muted)]">v{r.version}</p>
        </div>
      ),
    },
    {
      key: 'property_type',
      header: 'Applies To',
      render: (r) => (
        <span className="text-xs capitalize text-[var(--color-text-secondary)]">
          {r.property_type.replace('_', ' ')} · {r.usage_category.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'calculation_method',
      header: 'Method & Rates',
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono uppercase text-[var(--color-emerald-primary)]">
            {r.calculation_method.replace('_', ' ')}
          </p>
          <p className="text-[var(--color-text-muted)]">
            Built: {formatCurrency(Number(r.base_rate_per_sqft))}/sqft · Fixed:{' '}
            {formatCurrency(Number(r.fixed_charge))}
          </p>
        </div>
      ),
    },
    {
      key: 'effective',
      header: 'Effective Period',
      render: (r) => (
        <span className="text-xs text-[var(--color-text-secondary)]">
          {r.effective_from} → {r.effective_to ?? 'Open'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      header: 'Manage',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton size="sm" onClick={() => openEditModal(r)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </OutlineButton>
          <OutlineButton
            size="sm"
            onClick={() => toggleMutation.mutate(r)}
            disabled={toggleMutation.isPending}
          >
            <Power className="h-3.5 w-3.5" aria-hidden="true" />
            {r.is_active ? 'Deactivate' : 'Activate'}
          </OutlineButton>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Tax Rules' }]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="type-h2 text-[var(--color-text-primary)]">Tax Rule Configuration</h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Configure municipal tax rules supplied by local authority schedules. Editing
              increments rule versions while historical assessments keep immutable snapshots.
            </p>
          </div>
          <PrimaryButton onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Configure Tax Rule
          </PrimaryButton>
        </div>

        <div className="max-w-xs">
          <FilterDropdown
            label="Property Type"
            value={propertyTypeFilter}
            onChange={(v) => setPropertyTypeFilter(v as PropertyType | '')}
            options={[
              { label: 'All Property Types', value: '' },
              { label: 'Residential', value: 'residential' },
              { label: 'Commercial', value: 'commercial' },
              { label: 'Industrial', value: 'industrial' },
              { label: 'Mixed Use', value: 'mixed_use' },
              { label: 'Vacant Land', value: 'vacant_land' },
            ]}
          />
        </div>

        {rulesQuery.isError ? (
          <ErrorState
            title="Unable to load tax rules"
            description="Could not retrieve configured taxation rules."
            onRetry={() => void rulesQuery.refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={rules}
            getRowKey={(r) => r.id}
            loading={rulesQuery.isLoading}
            emptyTitle="No tax rules configured"
            emptyDescription="Add an official municipal rate rule before issuing assessments."
          />
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          size="lg"
          title={
            editingRule ? `Edit Tax Rule (v${editingRule.version})` : 'Configure Municipal Tax Rule'
          }
          description="Enter approved municipality rates, rebates, penalties, and effective window."
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {editingRule?.is_active && (
              <Alert
                tone="warning"
                title="Modifying Active Tax Rule"
                description="Saving updates creates rule version v+1 for future assessments. Existing generated assessments remain unchanged via stored rule snapshots."
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Rule Name"
                required
                placeholder="e.g., Central Residential Schedule 2026"
                error={errors.ruleName?.message}
                {...register('ruleName')}
              />
              <Select
                label="Ward Scope (Optional)"
                options={[
                  { label: 'All Municipal Wards (Global)', value: '' },
                  ...(wardsQuery.data ?? []).map((w) => ({
                    label: `${w.wardCode} — ${w.wardName}`,
                    value: w.wardId,
                  })),
                ]}
                {...register('wardId')}
              />
              <Select
                label="Property Type"
                options={[
                  { label: 'Residential', value: 'residential' },
                  { label: 'Commercial', value: 'commercial' },
                  { label: 'Industrial', value: 'industrial' },
                  { label: 'Mixed Use', value: 'mixed_use' },
                  { label: 'Vacant Land', value: 'vacant_land' },
                ]}
                {...register('propertyType')}
              />
              <Select
                label="Usage Category"
                options={[
                  { label: 'Self Occupied', value: 'self_occupied' },
                  { label: 'Rented', value: 'rented' },
                  { label: 'Commercial', value: 'commercial' },
                  { label: 'Institutional', value: 'institutional' },
                ]}
                {...register('usageCategory')}
              />
              <Select
                label="Calculation Method"
                options={[
                  { label: 'Area Rate (Built-up + Land)', value: 'area_rate' },
                  { label: 'Fixed Flat Charge', value: 'fixed_flat' },
                  { label: 'Hybrid (Fixed + Area Rate)', value: 'hybrid' },
                ]}
                {...register('calculationMethod')}
              />
              <Input
                label="Due Date Window (Days)"
                type="number"
                error={errors.dueDateDays?.message}
                {...register('dueDateDays')}
              />
              <Input
                label="Built-up Rate (INR / sq.ft)"
                type="number"
                step="0.01"
                error={errors.baseRatePerSqft?.message}
                {...register('baseRatePerSqft')}
              />
              <Input
                label="Land Rate (INR / sq.ft)"
                type="number"
                step="0.01"
                error={errors.landRatePerSqft?.message}
                {...register('landRatePerSqft')}
              />
              <Input
                label="Fixed Charge (INR)"
                type="number"
                step="0.01"
                error={errors.fixedCharge?.message}
                {...register('fixedCharge')}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Rebate (%)"
                  type="number"
                  step="0.1"
                  error={errors.rebatePercent?.message}
                  {...register('rebatePercent')}
                />
                <Input
                  label="Penalty (%)"
                  type="number"
                  step="0.1"
                  error={errors.penaltyPercent?.message}
                  {...register('penaltyPercent')}
                />
              </div>
              <Input
                label="Effective From"
                type="date"
                error={errors.effectiveFrom?.message}
                {...register('effectiveFrom')}
              />
              <Input
                label="Effective To (Optional)"
                type="date"
                error={errors.effectiveTo?.message}
                {...register('effectiveTo')}
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <OutlineButton type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </OutlineButton>
              <LoadingButton type="submit" loading={isSubmitting}>
                {editingRule ? 'Save Updated Version' : 'Create Tax Rule'}
              </LoadingButton>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
