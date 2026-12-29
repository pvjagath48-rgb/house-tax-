import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Save, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { LoadingButton, OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Checkbox } from '../../components/ui/Checkbox';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Pagination } from '../../components/ui/Pagination';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { notificationService } from '../../services/notification.service';
import type {
  NotificationCategory,
  NotificationItem,
  NotificationPreferences,
} from '../../types/portal';

const PAGE_LIMIT = 15;

function getEntityLink(item: NotificationItem): string | null {
  if (!item.entity_type || !item.entity_id) return null;
  if (item.entity_type === 'property') return `/properties/${item.entity_id}`;
  if (item.entity_type === 'tax_assessment') return `/assessments/${item.entity_id}`;
  if (item.entity_type === 'receipt') return `/receipts/${item.entity_id}`;
  if (item.entity_type === 'payment') return `/payments/history`;
  return null;
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [category, setCategory] = useState<NotificationCategory | ''>('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'feed' | 'preferences'>('feed');

  const notificationsQuery = useQuery({
    queryKey: ['citizen-notifications', 'all', { page, category, filter }],
    queryFn: ({ signal }) =>
      notificationService.list(page, PAGE_LIMIT, signal, {
        category,
        unreadOnly: filter === 'unread',
      }),
    placeholderData: keepPreviousData,
  });

  const preferencesQuery = useQuery({
    queryKey: ['citizen-notification-preferences'],
    queryFn: ({ signal }) => notificationService.getPreferences(signal),
    enabled: activeTab === 'preferences',
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['citizen-notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['citizen-notifications'] });
      notify({ tone: 'success', title: 'All Notifications Marked Read' });
    },
  });

  const savePrefsMutation = useMutation({
    mutationFn: (patch: Partial<Omit<NotificationPreferences, 'user_id' | 'updated_at'>>) =>
      notificationService.updatePreferences(patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['citizen-notification-preferences'] });
      notify({
        tone: 'success',
        title: 'Preferences Saved',
        description: 'Your email and in-app communication settings have been updated.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Save Failed',
        description: err instanceof ApiError ? err.message : 'Unable to save preferences.',
      });
    },
  });

  const items = notificationsQuery.data?.items ?? [];
  const total = notificationsQuery.data?.meta?.total ?? items.length;
  const prefs = preferencesQuery.data;

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'Notifications' }]}
      headerActions={
        <div className="flex items-center gap-2">
          <OutlineButton
            size="sm"
            onClick={() => setActiveTab((t) => (t === 'feed' ? 'preferences' : 'feed'))}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {activeTab === 'feed' ? 'Preferences' : 'View Feed'}
          </OutlineButton>
          {activeTab === 'feed' && (
            <LoadingButton
              size="sm"
              loading={markAllMutation.isPending}
              loadingText="Updating..."
              leftIcon={<CheckCheck className="h-4 w-4" aria-hidden="true" />}
              onClick={() => markAllMutation.mutate()}
            >
              Mark All Read
            </LoadingButton>
          )}
        </div>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="type-h1 text-[var(--color-text-primary)]">
              {activeTab === 'feed' ? 'Notifications' : 'Notification Preferences'}
            </h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              {activeTab === 'feed'
                ? 'Property approvals, tax assessments, scheduled due reminders, and digital receipt alerts.'
                : 'Control optional email categories while keeping essential account security updates active.'}
            </p>
          </div>

          {activeTab === 'feed' && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-44">
                <FilterDropdown
                  label="Category"
                  value={category}
                  onChange={(val) => {
                    setCategory(val as NotificationCategory | '');
                    setPage(1);
                  }}
                  options={[
                    { label: 'All Categories', value: '' },
                    { label: 'Account', value: 'account' },
                    { label: 'Property', value: 'property' },
                    { label: 'Assessment', value: 'assessment' },
                    { label: 'Payment', value: 'payment' },
                    { label: 'Reminder', value: 'reminder' },
                    { label: 'System', value: 'system' },
                  ]}
                />
              </div>
              <OutlineButton
                size="sm"
                aria-pressed={filter === 'all'}
                onClick={() => {
                  setFilter('all');
                  setPage(1);
                }}
              >
                All
              </OutlineButton>
              <OutlineButton
                size="sm"
                aria-pressed={filter === 'unread'}
                onClick={() => {
                  setFilter('unread');
                  setPage(1);
                }}
              >
                Unread
              </OutlineButton>
            </div>
          )}
        </div>

        {activeTab === 'preferences' ? (
          preferencesQuery.isLoading || !prefs ? (
            <PremiumCard interactive={false}>
              <SkeletonLoader lines={6} />
            </PremiumCard>
          ) : preferencesQuery.isError ? (
            <ErrorState
              title="Unable to load preferences"
              onRetry={() => void preferencesQuery.refetch()}
            />
          ) : (
            <PremiumCard interactive={false} className="space-y-5">
              <Alert
                tone="info"
                title="Account & Security Communications"
                description="Essential account registration, email confirmation, and password recovery notices remain enabled to protect citizen account security."
              />

              <div className="space-y-4">
                <Checkbox
                  label="Email notifications for Property submission, approval, and rejection updates"
                  checked={prefs.email_property_updates}
                  disabled={savePrefsMutation.isPending}
                  onChange={(e) =>
                    savePrefsMutation.mutate({ email_property_updates: e.target.checked })
                  }
                />
                <Checkbox
                  label="Email notifications when new Tax Assessments are generated"
                  checked={prefs.email_assessment_updates}
                  disabled={savePrefsMutation.isPending}
                  onChange={(e) =>
                    savePrefsMutation.mutate({ email_assessment_updates: e.target.checked })
                  }
                />
                <Checkbox
                  label="Email confirmations for verified Payments and Digital Receipts"
                  checked={prefs.email_payment_updates}
                  disabled={savePrefsMutation.isPending}
                  onChange={(e) =>
                    savePrefsMutation.mutate({ email_payment_updates: e.target.checked })
                  }
                />
                <Checkbox
                  label="Scheduled Upcoming Due & Overdue Property Tax Reminders"
                  checked={prefs.email_tax_reminders}
                  disabled={savePrefsMutation.isPending}
                  onChange={(e) =>
                    savePrefsMutation.mutate({ email_tax_reminders: e.target.checked })
                  }
                />
                <Checkbox
                  label="General Municipal Announcements & System Notices"
                  checked={prefs.email_announcements}
                  disabled={savePrefsMutation.isPending}
                  onChange={(e) =>
                    savePrefsMutation.mutate({ email_announcements: e.target.checked })
                  }
                />
                <div className="border-t border-[var(--color-border)] pt-4">
                  <Checkbox
                    label="Enable In-App Portal Notification Feed"
                    checked={prefs.in_app_enabled}
                    disabled={savePrefsMutation.isPending}
                    onChange={(e) => savePrefsMutation.mutate({ in_app_enabled: e.target.checked })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Save className="h-3.5 w-3.5 text-[var(--color-emerald-primary)]" />
                  Changes apply immediately upon toggle.
                </span>
                <span>Updated {new Date(prefs.updated_at).toLocaleString('en-IN')}</span>
              </div>
            </PremiumCard>
          )
        ) : notificationsQuery.isLoading ? (
          <PremiumCard interactive={false}>
            <SkeletonLoader lines={4} />
          </PremiumCard>
        ) : notificationsQuery.isError ? (
          <ErrorState
            title="Could not load notifications"
            description={
              notificationsQuery.error instanceof ApiError
                ? notificationsQuery.error.message
                : 'The service could not complete your request right now. Please try again.'
            }
            onRetry={() => void notificationsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No Notifications"
            description="You're all caught up on property and tax activity."
            icon={<Bell className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {items.map((item) => {
                const link = getEntityLink(item);
                return (
                  <PremiumCard
                    key={item.id}
                    interactive={false}
                    className={
                      item.is_read
                        ? 'opacity-80'
                        : 'border-[var(--color-emerald-border)] bg-[var(--color-surface-elevated)]'
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {!item.is_read && (
                            <span
                              aria-label="Unread notification"
                              className="h-2.5 w-2.5 rounded-full bg-[var(--color-emerald-primary)]"
                            />
                          )}
                          <h2 className="type-h4 text-[var(--color-text-primary)]">{item.title}</h2>
                          {item.category && (
                            <span className="rounded bg-[var(--color-emerald-muted)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-emerald-primary)] uppercase">
                              {item.category}
                            </span>
                          )}
                        </div>
                        <p className="type-body-sm text-[var(--color-text-secondary)]">
                          {item.message}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {new Date(item.created_at).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {link && (
                          <Link
                            to={link}
                            className="type-body-sm font-medium text-[var(--color-emerald-primary)] hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        )}
                        {!item.is_read && (
                          <OutlineButton size="sm" onClick={() => markReadMutation.mutate(item.id)}>
                            Mark Read
                          </OutlineButton>
                        )}
                      </div>
                    </div>
                  </PremiumCard>
                );
              })}
            </div>
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(total / PAGE_LIMIT))}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </CitizenLayout>
  );
}
