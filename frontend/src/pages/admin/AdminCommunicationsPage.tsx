import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Mail, RefreshCw, Send } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../hooks/useToast';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import { ApiError } from '../../services/api';
import type {
  CommunicationDelivery,
  DeliveryStatus,
  NotificationCategory,
} from '../../types/portal';

const PAGE_LIMIT = 15;

export function AdminCommunicationsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<NotificationCategory | ''>('');
  const [status, setStatus] = useState<DeliveryStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [targetScope, setTargetScope] = useState<'all_citizens' | 'ward' | 'user'>('all_citizens');
  const [wardId, setWardId] = useState('');
  const [userId, setUserId] = useState('');
  const [type, setType] = useState<'system_announcement' | 'property_notice' | 'payment_reminder'>(
    'system_announcement',
  );
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [confirmBroadOpen, setConfirmBroadOpen] = useState(false);

  const wardsQuery = useQuery({
    queryKey: ['admin', 'wards'],
    queryFn: ({ signal }) => adminService.listWards(signal),
  });

  const citizensQuery = useQuery({
    queryKey: ['admin', 'citizens', 'comms-dropdown'],
    queryFn: ({ signal }) => adminService.listCitizens({ page: 1, limit: 100 }, signal),
  });

  const deliveriesQuery = useQuery({
    queryKey: ['admin', 'communications', { page, search, category, status, from, to }],
    queryFn: ({ signal }) =>
      adminService.listCommunications(
        { page, limit: PAGE_LIMIT, search, category, status, from, to },
        signal,
      ),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => adminService.retryCommunication(id),
    onMutate: (id) => setRetryingId(id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'communications'] });
      notify({
        tone: updated.delivery_status === 'sent' ? 'success' : 'warning',
        title: `Retry Outcome: ${updated.delivery_status}`,
        description: `${updated.template_name} for ${updated.recipient_email}`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Retry Failed',
        description: err instanceof ApiError ? err.message : 'Unable to retry delivery.',
      });
    },
    onSettled: () => setRetryingId(null),
  });

  const announceMutation = useMutation({
    mutationFn: (confirmLargeAudience: boolean) =>
      adminService.sendAnnouncement({
        targetScope,
        wardId: targetScope === 'ward' ? wardId : undefined,
        userId: targetScope === 'user' ? userId : undefined,
        type,
        title,
        message,
        confirmLargeAudience,
      }),
    onSuccess: (res) => {
      setConfirmBroadOpen(false);
      setTitle('');
      setMessage('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'communications'] });
      notify({
        tone: 'success',
        title: 'Announcement Dispatched',
        description: `Processed ${res.deliveredCount} of ${res.recipientCount} recipient(s).`,
      });
    },
    onError: (err) => {
      setConfirmBroadOpen(false);
      notify({
        tone: 'error',
        title: 'Announcement Failed',
        description: err instanceof ApiError ? err.message : 'Unable to dispatch announcement.',
      });
    },
  });

  const handleDispatchClick = () => {
    if (title.trim().length < 3 || message.trim().length < 5) {
      notify({
        tone: 'error',
        title: 'Invalid Announcement',
        description: 'Enter both a subject (>= 3 chars) and message (>= 5 chars).',
      });
      return;
    }
    if (targetScope === 'all_citizens' || targetScope === 'ward') {
      setConfirmBroadOpen(true);
      return;
    }
    announceMutation.mutate(true);
  };

  const columns: DataTableColumn<CommunicationDelivery>[] = [
    {
      key: 'subject',
      header: 'Subject & Template',
      render: (r) => (
        <div>
          <p className="font-medium text-[var(--color-text-primary)]">{r.subject}</p>
          <p className="font-mono text-xs text-[var(--color-text-muted)]">
            {r.template_name} · {r.category}
          </p>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient & Channel',
      render: (r) => (
        <div>
          <p className="text-xs text-[var(--color-text-primary)]">{r.recipient_email}</p>
          <p className="font-mono text-[10px] text-[var(--color-text-muted)] uppercase">
            {r.channel} · {r.provider}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Delivery Status',
      render: (r) => (
        <div>
          <StatusBadge
            status={
              r.delivery_status === 'sent'
                ? 'approved'
                : r.delivery_status === 'permanently_failed'
                  ? 'failed'
                  : 'pending'
            }
          />
          <p className="mt-1 text-[10px] text-[var(--color-text-muted)]">
            Attempts: {r.retry_count}/{r.max_retries}
            {r.error_category ? ` · ${r.error_category}` : ''}
          </p>
        </div>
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
    {
      key: 'actions',
      header: 'Retry',
      align: 'right',
      render: (r) =>
        r.delivery_status === 'retrying' || r.delivery_status === 'failed' ? (
          <LoadingButton
            size="sm"
            variant="outline"
            loading={retryingId === r.id}
            onClick={() => retryMutation.mutate(r.id)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </LoadingButton>
        ) : (
          <span className="text-xs text-[var(--color-text-muted)]">—</span>
        ),
    },
  ];

  const emailConfig = deliveriesQuery.data?.meta?.emailConfig;

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Communications' },
      ]}
      headerActions={
        <Link to="/admin/notification-templates">
          <OutlineButton size="sm">
            <Mail className="h-4 w-4" aria-hidden="true" />
            Preview Templates
          </OutlineButton>
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="type-h2 text-[var(--color-text-primary)]">
              Communication &amp; Email Delivery Centre
            </h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              Track transactional email deliveries via Resend, retry failed dispatches, and send
              confirmed municipal announcements.
            </p>
          </div>
          <Link to="/admin/notifications">
            <OutlineButton size="sm">
              <Bell className="h-4 w-4" aria-hidden="true" />
              In-App Feed
            </OutlineButton>
          </Link>
        </div>

        {emailConfig && (
          <Alert
            tone={emailConfig.liveDeliveryActive ? 'info' : 'warning'}
            title={
              emailConfig.liveDeliveryActive
                ? `Resend Live Transactional Delivery Active (${emailConfig.fromAddress})`
                : `Development / Safe Mock Email Mode (${emailConfig.mode})`
            }
            description={
              emailConfig.warnings.length > 0
                ? emailConfig.warnings.join(' ')
                : 'Transactional notifications are tracked with exponential retry backoff.'
            }
          />
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <PremiumCard className="space-y-4 lg:col-span-4">
            <h2 className="type-h4 text-[var(--color-text-primary)]">Dispatch Announcement</h2>
            <Select
              label="Audience Scope"
              value={targetScope}
              onChange={(e) => setTargetScope(e.target.value as 'all_citizens' | 'ward' | 'user')}
              options={[
                { label: 'All Registered Citizens', value: 'all_citizens' },
                { label: 'Specific Municipal Ward', value: 'ward' },
                { label: 'Single Citizen', value: 'user' },
              ]}
            />

            {targetScope === 'ward' && (
              <Select
                label="Ward"
                value={wardId}
                onChange={(e) => setWardId(e.target.value)}
                options={[
                  { label: 'Select ward...', value: '' },
                  ...(wardsQuery.data ?? []).map((w) => ({
                    label: `${w.wardCode} — ${w.wardName}`,
                    value: w.wardId,
                  })),
                ]}
              />
            )}

            {targetScope === 'user' && (
              <Select
                label="Citizen"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                options={[
                  { label: 'Select citizen...', value: '' },
                  ...(citizensQuery.data?.data ?? []).map((c) => ({
                    label: `${c.full_name} (${c.email})`,
                    value: c.id,
                  })),
                ]}
              />
            )}

            <Select
              label="Category"
              value={type}
              onChange={(e) =>
                setType(
                  e.target.value as 'system_announcement' | 'property_notice' | 'payment_reminder',
                )
              }
              options={[
                { label: 'System Announcement', value: 'system_announcement' },
                { label: 'Property Notice', value: 'property_notice' },
                { label: 'Payment Reminder', value: 'payment_reminder' },
              ]}
            />

            <Input
              label="Subject"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Scheduled Maintenance Window"
            />

            <Textarea
              label="Message Body"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Enter municipal communication message..."
            />

            <PrimaryButton
              className="w-full"
              loading={announceMutation.isPending}
              onClick={handleDispatchClick}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Announcement
            </PrimaryButton>
          </PremiumCard>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="lg:col-span-2">
                <SearchInput
                  value={search}
                  onValueChange={(v) => {
                    setSearch(v);
                    setPage(1);
                  }}
                  placeholder="Search email, subject, template..."
                />
              </div>
              <FilterDropdown
                label="Category"
                value={category}
                onChange={(v) => {
                  setCategory(v as NotificationCategory | '');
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
              <FilterDropdown
                label="Status"
                value={status}
                onChange={(v) => {
                  setStatus(v as DeliveryStatus | '');
                  setPage(1);
                }}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'Sent', value: 'sent' },
                  { label: 'Retrying', value: 'retrying' },
                  { label: 'Failed', value: 'failed' },
                  { label: 'Permanently Failed', value: 'permanently_failed' },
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

            {deliveriesQuery.isError ? (
              <ErrorState
                title="Unable to load delivery logs"
                description="Could not query email delivery history."
                onRetry={() => void deliveriesQuery.refetch()}
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={deliveriesQuery.data?.data ?? []}
                  getRowKey={(r) => r.id}
                  loading={deliveriesQuery.isLoading}
                  emptyTitle="No delivery records yet"
                  emptyDescription="Automated workflow emails and announcements appear here."
                />
                <Pagination
                  page={page}
                  totalPages={Math.max(
                    1,
                    Math.ceil((deliveriesQuery.data?.meta?.total ?? 0) / PAGE_LIMIT),
                  )}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        </div>

        <ConfirmationDialog
          open={confirmBroadOpen}
          onClose={() => setConfirmBroadOpen(false)}
          onConfirm={() => announceMutation.mutate(true)}
          loading={announceMutation.isPending}
          title="Confirm Multi-Recipient Announcement"
          description={`You are dispatching "${title}" to ${targetScope === 'all_citizens' ? 'all active citizens' : 'the selected ward'}. Citizen email preferences remain respected.`}
          confirmLabel="Confirm & Dispatch"
        />
      </div>
    </AdminLayout>
  );
}
