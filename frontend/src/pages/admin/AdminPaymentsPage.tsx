import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';
import type { AdminPaymentRecord } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const PAGE_LIMIT = 15;

export function AdminPaymentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [provider, setProvider] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<AdminPaymentRecord | null>(null);
  const [upiOnly, setUpiOnly] = useState(true);
  const queryClient = useQueryClient();

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'payments', { page, search, status, provider, from, to, upiOnly }],
    queryFn: ({ signal }) =>
      upiOnly ? adminService.listUpiPayments({ page, limit: PAGE_LIMIT, status }, signal) : adminService.listPayments(
        { page, limit: PAGE_LIMIT, search, status, provider, from, to },
        signal,
    ),
    placeholderData: keepPreviousData,
  });
  const verify = useMutation({ mutationFn: (id: string) => adminService.verifyUpiPayment(id), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] }); setSelected(null); } });
  const reject = useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => adminService.rejectUpiPayment(id, reason), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] }); setSelected(null); } });

  const columns: DataTableColumn<AdminPaymentRecord>[] = [
    {
      key: 'ref',
      header: 'Transaction Reference',
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-[var(--color-text-primary)]">
            {r.gateway_payment_id ?? r.gateway_order_id}
          </p>
          {r.is_simulated && (
            <span className="text-[10px] font-semibold text-[var(--color-warning)] uppercase">
              Simulated Demo
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'citizen',
      header: 'Citizen & Property',
      render: (r) => (
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">{r.citizen_name}</p>
          <p className="font-mono text-xs text-[var(--color-text-muted)]">
            {r.property_number} · FY {r.financial_year}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (r) => <span className="font-mono text-sm">{formatCurrency(Number(r.amount))}</span>,
    },
    {
      key: 'provider',
      header: 'Method',
      render: (r) => (
        <span className="text-xs capitalize text-[var(--color-text-secondary)]">
          {r.payment_method ?? r.provider}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Date',
      render: (r) => (
        <span className="text-xs text-[var(--color-text-secondary)]">
          {new Date(r.created_at).toLocaleDateString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Verification',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (r) => (
        <OutlineButton size="sm" onClick={() => setSelected(r)}>
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Inspect
        </OutlineButton>
      ),
    },
  ];

  return (
    <AdminLayout
      breadcrumbs={[{ label: 'Admin Console', to: '/admin/dashboard' }, { label: 'Payments' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">Payment Management</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Manual UPI submissions remain pending until an administrator checks the receiving account.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          <SearchInput
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Order, payment ref, citizen..."
          />
          <FilterDropdown
            label="Status"
            value={status}
            onChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Verified', value: 'verified' },
              { label: 'Pending verification', value: 'pending_verification' },
              { label: 'Rejected', value: 'rejected' },
              { label: 'Created', value: 'created' },
              { label: 'Pending', value: 'pending' },
              { label: 'Failed', value: 'failed' },
            ]}
          />
          <button className="rounded-lg border border-[var(--color-emerald-primary)]/30 px-3 py-2 text-sm text-[var(--color-emerald-primary)]" onClick={() => { setUpiOnly(!upiOnly); setPage(1); }}>{upiOnly ? 'Showing UPI QR' : 'Showing all payments'}</button>
          <FilterDropdown
            label="Gateway"
            value={provider}
            onChange={(val) => {
              setProvider(val);
              setPage(1);
            }}
            options={[
              { label: 'All Methods', value: '' },
              { label: 'Razorpay', value: 'razorpay' },
              { label: 'Simulated Demo', value: 'simulated' },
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

        {paymentsQuery.isError ? (
          <ErrorState
            title="Unable to load payments"
            description="Could not fetch transaction ledger."
            onRetry={() => void paymentsQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={paymentsQuery.data?.data ?? []}
              getRowKey={(r) => r.id}
              loading={paymentsQuery.isLoading}
              emptyTitle="No transactions found"
              emptyDescription="Adjust date range or filters to inspect gateway transactions."
            />
            <Pagination
              page={page}
              totalPages={Math.max(
                1,
                Math.ceil((paymentsQuery.data?.meta?.total ?? 0) / PAGE_LIMIT),
              )}
              onPageChange={setPage}
            />
          </>
        )}

        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title="Gateway Transaction Record"
          description={selected?.gateway_order_id}
        >
          {selected && (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Citizen</dt>
                <dd className="font-medium">{selected.citizen_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Property #</dt>
                <dd className="font-mono">{selected.property_number}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Order Reference</dt>
                <dd className="font-mono text-xs">{selected.gateway_order_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Payment Reference</dt>
                <dd className="font-mono text-xs">{selected.gateway_payment_id ?? 'Pending'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Amount</dt>
                <dd className="font-mono">{formatCurrency(Number(selected.amount))}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Verification Status</dt>
                <dd>
                  <StatusBadge status={selected.status} />
                </dd>
              </div>
              {selected.failure_reason && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[var(--color-error)]">Failure Reason</dt>
                  <dd className="text-xs text-[var(--color-error)]">{selected.failure_reason}</dd>
                </div>
              )}
              {selected.provider === 'upi_qr' && selected.status === 'pending_verification' && <div className="sm:col-span-2 flex gap-2 pt-3"><OutlineButton disabled={verify.isPending} onClick={() => { if (window.confirm('Confirm that the payment reached the designated UPI account?')) verify.mutate(selected.id); }}>Verify payment</OutlineButton><OutlineButton disabled={reject.isPending} onClick={() => { const reason = window.prompt('Reason for rejection'); if (reason) reject.mutate({ id: selected.id, reason }); }}>Reject payment</OutlineButton></div>}
            </dl>
          )}
        </Modal>
      </div>
    </AdminLayout>
  );
}
