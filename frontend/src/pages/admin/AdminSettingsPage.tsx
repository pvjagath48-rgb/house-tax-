import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Shield } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '../../components/feedback/Alert';
import { ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { LoadingButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Checkbox } from '../../components/ui/Checkbox';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type { AdminUserSummary, UserRole } from '../../types/portal';

export function AdminSettingsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.role === 'super_admin';

  const [platformName, setPlatformName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [activeFinancialYear, setActiveFinancialYear] = useState('');
  const [defaultDueDays, setDefaultDueDays] = useState(90);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [simulatedPaymentsBanner, setSimulatedPaymentsBanner] = useState(true);

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: ({ signal }) => adminService.getSettings(signal),
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'super-users'],
    queryFn: ({ signal }) => adminService.listUsers(signal),
    enabled: isSuperAdmin,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setPlatformName(settingsQuery.data.platformName);
      setSupportEmail(settingsQuery.data.supportEmail);
      setActiveFinancialYear(settingsQuery.data.activeFinancialYear);
      setDefaultDueDays(settingsQuery.data.defaultDueDays);
      setRemindersEnabled(settingsQuery.data.remindersEnabled);
      setSimulatedPaymentsBanner(settingsQuery.data.simulatedPaymentsBanner);
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      adminService.updateSettings({
        platformName,
        supportEmail,
        activeFinancialYear,
        defaultDueDays: Number(defaultDueDays),
        remindersEnabled,
        simulatedPaymentsBanner,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'recent-activity'] });
      notify({
        tone: 'success',
        title: 'System Settings Saved',
        description: 'Platform settings updated by Super Admin governance.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Save Failed',
        description: err instanceof ApiError ? err.message : 'Unable to save system settings.',
      });
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ targetId, role }: { targetId: string; role: UserRole }) =>
      adminService.updateUserRole(targetId, role),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'super-users'] });
      notify({
        tone: 'success',
        title: 'Role Updated',
        description: `${updated.full_name} assigned role ${updated.role}.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Role Change Blocked',
        description: err instanceof ApiError ? err.message : 'Unable to change user role.',
      });
    },
  });

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const userColumns: DataTableColumn<AdminUserSummary>[] = [
    {
      key: 'full_name',
      header: 'User Account',
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">{r.full_name}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Current Role',
      render: (r) => (
        <span className="rounded bg-[var(--color-emerald-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-emerald-primary)] uppercase">
          {r.role}
        </span>
      ),
    },
    {
      key: 'assign',
      header: 'Governance Role Assignment',
      align: 'right',
      render: (r) => (
        <div className="inline-block w-44">
          <Select
            aria-label={`Assign role for ${r.full_name}`}
            value={r.role}
            disabled={r.id === user?.id || roleMutation.isPending}
            onChange={(e) =>
              roleMutation.mutate({ targetId: r.id, role: e.target.value as UserRole })
            }
            options={[
              { label: 'Citizen', value: 'citizen' },
              { label: 'Admin', value: 'admin' },
              { label: 'Super Admin', value: 'super_admin' },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'System Settings' },
      ]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">
            System Settings &amp; Governance
          </h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Configure platform identity, active financial year, notification policies, and view
            non-secret gateway status. Privileged updates require Super Admin clearance.
          </p>
        </div>

        {!isSuperAdmin && (
          <Alert
            tone="warning"
            title="Read-Only Governance Mode (Admin)"
            description="Only Super Admin accounts can modify system configuration or assign user roles."
          />
        )}

        {settingsQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : settingsQuery.isError ? (
          <ErrorState
            title="Unable to load settings"
            description="Could not fetch platform settings."
            onRetry={() => void settingsQuery.refetch()}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <PremiumCard className="space-y-5 lg:col-span-2">
              <h2 className="type-h4 text-[var(--color-text-primary)]">
                Platform, Financial Year &amp; Notification Settings
              </h2>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Platform Name"
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    disabled={!isSuperAdmin}
                  />
                  <Input
                    label="Municipal Support Email"
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    disabled={!isSuperAdmin}
                    placeholder="support@municipality.example"
                  />
                  <Input
                    label="Active Financial Year"
                    value={activeFinancialYear}
                    onChange={(e) => setActiveFinancialYear(e.target.value)}
                    disabled={!isSuperAdmin}
                    placeholder="2026-2027"
                  />
                  <Input
                    label="Default Tax Due Days"
                    type="number"
                    min={1}
                    max={365}
                    value={defaultDueDays}
                    onChange={(e) => setDefaultDueDays(Number(e.target.value))}
                    disabled={!isSuperAdmin}
                  />
                </div>

                <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <Checkbox
                    label="Enable payment due reminders and notification dispatch"
                    checked={remindersEnabled}
                    onChange={(e) => setRemindersEnabled(e.target.checked)}
                    disabled={!isSuperAdmin}
                  />
                  <Checkbox
                    label="Display simulated payment disclaimer banner in demo mode"
                    checked={simulatedPaymentsBanner}
                    onChange={(e) => setSimulatedPaymentsBanner(e.target.checked)}
                    disabled={!isSuperAdmin}
                  />
                </div>

                {isSuperAdmin && (
                  <div className="flex justify-end pt-2">
                    <LoadingButton type="submit" loading={saveMutation.isPending}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      Save Governance Settings
                    </LoadingButton>
                  </div>
                )}
              </form>
            </PremiumCard>

            <PremiumCard className="space-y-4">
              <h2 className="type-h4 text-[var(--color-text-primary)]">
                Payment &amp; Environment
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Secret credentials (Razorpay secret key, Supabase service-role key) are strictly
                excluded from client responses.
              </p>
              <dl className="space-y-3 border-t border-[var(--color-border)] pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-secondary)]">Runtime Mode</dt>
                  <dd className="font-mono uppercase text-[var(--color-text-primary)]">
                    {settingsQuery.data?.environment}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-secondary)]">Simulated Demo Mode</dt>
                  <dd className="font-mono text-[var(--color-warning)]">
                    {settingsQuery.data?.simulatedPaymentsEnabled ? 'Enabled' : 'Disabled'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-secondary)]">Razorpay Gateway Keys</dt>
                  <dd className="font-mono text-[var(--color-emerald-primary)]">
                    {settingsQuery.data?.razorpayConfigured ? 'Configured' : 'Not Configured'}
                  </dd>
                </div>
              </dl>
            </PremiumCard>
          </div>
        )}

        {isSuperAdmin && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--color-emerald-primary)]" aria-hidden="true" />
              <h2 className="type-h3 text-[var(--color-text-primary)]">
                Privileged User Role Management
              </h2>
            </div>
            <DataTable
              columns={userColumns}
              data={usersQuery.data ?? []}
              getRowKey={(r) => r.id}
              loading={usersQuery.isLoading}
              emptyTitle="No user accounts found"
              emptyDescription="Registered citizen and administrator profiles appear here."
            />
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
