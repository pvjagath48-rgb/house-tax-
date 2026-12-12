import { useQuery } from '@tanstack/react-query';
import { CreditCard, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { SearchInput } from '../../components/ui/SearchInput';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { assessmentService } from '../../services/assessment.service';
import { paymentService } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { receiptService } from '../../services/receipt.service';
import type { Payment } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

const PAGE_SIZE = 10;

export function PaymentHistoryPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ['citizen-payments'],
    queryFn: ({ signal }) => paymentService.list(1, 100, signal),
  });
  const assessmentsQuery = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: ({ signal }) => assessmentService.list(1, 100, signal),
  });
  const propertiesQuery = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: ({ signal }) => propertyService.list(1, 100, signal),
  });

  const assessmentMap = useMemo(
    () => new Map((assessmentsQuery.data?.items ?? []).map((a) => [a.id, a])),
    [assessmentsQuery.data?.items],
  );
  const propertyMap = useMemo(
    () => new Map((propertiesQuery.data?.items ?? []).map((p) => [p.id, p])),
    [propertiesQuery.data?.items],
  );

  const filtered = useMemo(() => {
    return (paymentsQuery.data?.items ?? []).filter((pay) => {
      const q = search.toLowerCase();
      const assess = assessmentMap.get(pay.assessment_id);
      const prop = assess ? propertyMap.get(assess.property_id) : undefined;
      const matchesSearch =
        !q ||
        pay.gateway_order_id.toLowerCase().includes(q) ||
        (pay.gateway_payment_id ?? '').toLowerCase().includes(q) ||
        (prop?.property_number ?? '').toLowerCase().includes(q);
      const matchesStatus = !statusFilter || pay.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [paymentsQuery.data?.items, search, statusFilter, assessmentMap, propertyMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDownloadReceipt = async (paymentId: string) => {
    try {
      const receipt = await paymentService.getReceiptForPayment(paymentId);
      await receiptService.downloadPdf(receipt.id, receipt.receipt_number);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Receipt Unavailable',
        description: err instanceof ApiError ? err.message : 'Unable to download receipt.',
      });
    }
  };

  const columns: ReadonlyArray<DataTableColumn<Payment>> = [
    {
      key: 'ref',
      header: 'Transaction Ref',
      render: (r) => (
        <span className="font-mono text-xs text-[var(--color-text-primary)]">
          {r.gateway_payment_id ?? r.gateway_order_id}
        </span>
      ),
    },
    {
      key: 'property',
      header: 'Property No.',
      render: (r) => {
        const assess = assessmentMap.get(r.assessment_id);
        return (
          <span className="font-mono text-xs text-[var(--color-emerald-primary)]">
            {assess ? (propertyMap.get(assess.property_id)?.property_number ?? '—') : '—'}
          </span>
        );
      },
    },
    {
      key: 'fy',
      header: 'Financial Year',
      render: (r) => assessmentMap.get(r.assessment_id)?.financial_year ?? '—',
    },
    {
      key: 'date',
      header: 'Payment Date',
      render: (r) => new Date(r.verified_at ?? r.created_at).toLocaleDateString(),
    },
    {
      key: 'method',
      header: 'Method',
      render: (r) => (
        <span className="capitalize">
          {r.is_simulated ? 'Simulated Demo' : (r.payment_method ?? r.provider)}
        </span>
      ),
    },
    { key: 'amount', header: 'Amount', render: (r) => formatCurrency(Number(r.amount)) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton size="sm" onClick={() => setSelectedPayment(r)}>
            Details
          </OutlineButton>
          {r.status === 'verified' && (
            <PrimaryButton
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => void handleDownloadReceipt(r.id)}
            >
              Receipt
            </PrimaryButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <CitizenLayout
      breadcrumbs={[
        { label: 'Citizen Portal', to: '/dashboard' },
        { label: 'Payments', to: '/payments' },
        { label: 'History' },
      ]}
      headerActions={
        <PrimaryButton size="sm" onClick={() => navigate('/payments')}>
          Make Payment
        </PrimaryButton>
      }
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h1 text-[var(--color-text-primary)]">Payment History</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Search verified transactions and download associated PDF receipts.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search transaction reference or property..."
            wrapperClassName="sm:w-72"
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            placeholder="All statuses"
            options={[
              { label: 'Verified', value: 'verified' },
              { label: 'Created', value: 'created' },
              { label: 'Failed', value: 'failed' },
            ]}
          />
        </div>

        {paymentsQuery.isError ? (
          <ErrorState
            title="Could not load payment history"
            description={
              paymentsQuery.error instanceof ApiError
                ? paymentsQuery.error.message
                : 'The payment service could not complete your request right now. Please try again.'
            }
            onRetry={() => void paymentsQuery.refetch()}
          />
        ) : paged.length === 0 && !paymentsQuery.isLoading ? (
          <EmptyState
            title="No Payments Found"
            description="Verified and initiated payment attempts will appear here."
            icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <DataTable
            columns={columns}
            data={paged}
            loading={paymentsQuery.isLoading}
            getRowKey={(r) => r.id}
          />
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      <Modal
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title="Payment Transaction Details"
        footer={<OutlineButton onClick={() => setSelectedPayment(null)}>Close</OutlineButton>}
      >
        {selectedPayment && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Order ID</dt>
              <dd className="font-mono text-[var(--color-text-primary)]">
                {selectedPayment.gateway_order_id}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Payment Ref</dt>
              <dd className="font-mono text-[var(--color-text-primary)]">
                {selectedPayment.gateway_payment_id ?? 'Not verified'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Amount</dt>
              <dd className="font-semibold text-[var(--color-emerald-primary)]">
                {formatCurrency(Number(selectedPayment.amount))}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Mode</dt>
              <dd>
                {selectedPayment.is_simulated
                  ? 'Simulated Demonstration'
                  : selectedPayment.provider}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-muted)]">Status</dt>
              <dd>
                <StatusBadge status={selectedPayment.status} />
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </CitizenLayout>
  );
}
