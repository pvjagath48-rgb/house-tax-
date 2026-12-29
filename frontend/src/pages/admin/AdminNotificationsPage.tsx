import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Send } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { LoadingButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';

const notificationSchema = z
  .object({
    targetScope: z.enum(['all_citizens', 'ward', 'user']),
    wardId: z.string().optional(),
    userId: z.string().optional(),
    type: z.enum(['system_announcement', 'property_notice', 'payment_reminder']),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
    message: z.string().trim().min(5, 'Message must be at least 5 characters').max(800),
  })
  .superRefine((val, ctx) => {
    if (val.targetScope === 'ward' && !val.wardId) {
      ctx.addIssue({ code: 'custom', path: ['wardId'], message: 'Select a target ward' });
    }
    if (val.targetScope === 'user' && !val.userId) {
      ctx.addIssue({ code: 'custom', path: ['userId'], message: 'Select a target citizen' });
    }
  });

type NotificationFormValues = z.infer<typeof notificationSchema>;

export function AdminNotificationsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const citizensQuery = useQuery({
    queryKey: ['admin', 'citizens', 'all-dropdown'],
    queryFn: ({ signal }) => adminService.listCitizens({ page: 1, limit: 100 }, signal),
  });

  const notificationsQuery = useQuery({
    queryKey: ['admin', 'notifications', { page, typeFilter }],
    queryFn: ({ signal }) =>
      adminService.listNotifications({ page, limit: 15, type: typeFilter || undefined }, signal),
    placeholderData: keepPreviousData,
  });

  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: {
      targetScope: 'all_citizens',
      wardId: '',
      userId: '',
      type: 'system_announcement',
      title: '',
      message: '',
    },
  });

  const targetScope = watch('targetScope');

  const onSubmit = async (values: NotificationFormValues) => {
    try {
      const res = await adminService.sendNotification({
        targetScope: values.targetScope,
        wardId: values.targetScope === 'ward' ? values.wardId : undefined,
        userId: values.targetScope === 'user' ? values.userId : undefined,
        type: values.type,
        title: values.title,
        message: values.message,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'recent-activity'] });
      notify({
        tone: 'success',
        title: 'Notification Dispatched',
        description: `Delivered to ${res.sentCount} authorized recipient(s).`,
      });
      reset({ ...values, title: '', message: '' });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Dispatch Failed',
        description: err instanceof ApiError ? err.message : 'Unable to send notification.',
      });
    }
  };

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Notifications' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">Notification Governance</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Dispatch authorized municipal announcements, ward property notices, and payment
            reminders with audited recipient scoping.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <PremiumCard className="space-y-4 lg:col-span-5">
            <h2 className="type-h4 text-[var(--color-text-primary)]">Compose Notification</h2>
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <Select
                label="Recipient Scope"
                options={[
                  { label: 'All Registered Citizens', value: 'all_citizens' },
                  { label: 'Citizens in Specific Ward', value: 'ward' },
                  { label: 'Individual Citizen', value: 'user' },
                ]}
                {...register('targetScope')}
              />

              {targetScope === 'ward' && (
                <Select
                  label="Target Ward"
                  error={errors.wardId?.message}
                  options={[
                    { label: 'Select ward...', value: '' },
                    ...(wardsQuery.data ?? []).map((w) => ({
                      label: `${w.wardCode} — ${w.wardName}`,
                      value: w.wardId,
                    })),
                  ]}
                  {...register('wardId')}
                />
              )}

              {targetScope === 'user' && (
                <Select
                  label="Target Citizen"
                  error={errors.userId?.message}
                  options={[
                    { label: 'Select citizen...', value: '' },
                    ...(citizensQuery.data?.data ?? []).map((c) => ({
                      label: `${c.full_name} (${c.email})`,
                      value: c.id,
                    })),
                  ]}
                  {...register('userId')}
                />
              )}

              <Select
                label="Notification Category"
                options={[
                  { label: 'System Announcement', value: 'system_announcement' },
                  { label: 'Property Notice', value: 'property_notice' },
                  { label: 'Payment Reminder', value: 'payment_reminder' },
                ]}
                {...register('type')}
              />

              <Input
                label="Subject / Title"
                required
                placeholder="e.g., Q1 Property Tax Rebate Window Closing"
                error={errors.title?.message}
                {...register('title')}
              />

              <Textarea
                label="Message Body"
                required
                rows={4}
                placeholder="Enter official municipal communication..."
                error={errors.message?.message}
                {...register('message')}
              />

              <LoadingButton type="submit" loading={isSubmitting} className="w-full">
                <Send className="h-4 w-4" aria-hidden="true" />
                Dispatch Authorized Notice
              </LoadingButton>
            </form>
          </PremiumCard>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="type-h4 text-[var(--color-text-primary)]">Notification History</h2>
              <div className="w-56">
                <FilterDropdown
                  label="Category"
                  value={typeFilter}
                  onChange={(v) => {
                    setTypeFilter(v);
                    setPage(1);
                  }}
                  options={[
                    { label: 'All Categories', value: '' },
                    { label: 'System Announcement', value: 'system_announcement' },
                    { label: 'Property Notice', value: 'property_notice' },
                    { label: 'Payment Reminder', value: 'payment_reminder' },
                    { label: 'Property Approved', value: 'property_approved' },
                    { label: 'Assessment Issued', value: 'tax_assessment' },
                  ]}
                />
              </div>
            </div>

            {notificationsQuery.isError ? (
              <ErrorState
                title="Unable to load notifications"
                description="Could not retrieve notification history."
                onRetry={() => void notificationsQuery.refetch()}
              />
            ) : (notificationsQuery.data?.data ?? []).length === 0 &&
              !notificationsQuery.isLoading ? (
              <EmptyState
                icon={<Bell className="h-6 w-6 text-[var(--color-emerald-primary)]" />}
                title="No notifications logged"
                description="Sent announcements and automated citizen notices appear here."
              />
            ) : (
              <div className="space-y-3">
                {(notificationsQuery.data?.data ?? []).map((item) => (
                  <PremiumCard key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[var(--color-emerald-muted)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-emerald-primary)] uppercase">
                        {item.type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {new Date(item.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--color-text-secondary)]">{item.message}</p>
                  </PremiumCard>
                ))}
                <Pagination
                  page={page}
                  totalPages={Math.max(
                    1,
                    Math.ceil((notificationsQuery.data?.meta?.total ?? 0) / 15),
                  )}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
