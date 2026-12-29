import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Eye, Receipt as ReceiptIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Pagination } from '../../components/ui/Pagination';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { receiptService } from '../../services/receipt.service';
import type { Receipt } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';

export function ReceiptsListPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [page, setPage] = useState(1);

  const receiptsQuery = useQuery({
    queryKey: ['citizen-receipts', page],
    queryFn: ({ signal }) => receiptService.list(page, 15, signal),
    placeholderData: keepPreviousData,
  });

  const handleDownload = async (receipt: Receipt) => {
    try {
      await receiptService.downloadPdf(receipt.id, receipt.receipt_number);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Download Failed',
        description: err instanceof ApiError ? err.message : 'Unable to download PDF receipt.',
      });
    }
  };

  const items = receiptsQuery.data?.items ?? [];
  const total = receiptsQuery.data?.meta.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / 15));

  const columns: ReadonlyArray<DataTableColumn<Receipt>> = [
    {
      key: 'number',
      header: 'Receipt No.',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
          {r.receipt_number}
        </span>
      ),
    },
    {
      key: 'ref',
      header: 'Payment Reference',
      render: (r) => <span className="font-mono text-xs">{r.payment_reference}</span>,
    },
    { key: 'fy', header: 'Financial Year', render: (r) => r.financial_year },
    { key: 'amount', header: 'Amount Paid', render: (r) => formatCurrency(Number(r.amount_paid)) },
    {
      key: 'date',
      header: 'Payment Date',
      render: (r) => new Date(r.payment_date).toLocaleDateString(),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={r.transaction_status} />
          {r.is_simulated && (
            <span className="rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
              Simulated
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-2">
          <OutlineButton
            size="sm"
            leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => navigate(`/receipts/${r.id}`)}
          >
            Preview
          </OutlineButton>
          <PrimaryButton
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => void handleDownload(r)}
          >
            PDF
          </PrimaryButton>
        </div>
      ),
    },
  ];

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'Receipts' }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h1 text-[var(--color-text-primary)]">Digital Receipts</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Issued strictly from verified payment transactions. NIVARA receipts are project platform
            records and not official government receipts.
          </p>
        </div>

        {receiptsQuery.isError ? (
          <ErrorState
            title="Could not load receipts"
            onRetry={() => void receiptsQuery.refetch()}
          />
        ) : items.length === 0 && !receiptsQuery.isLoading ? (
          <EmptyState
            title="No Receipts Available"
            description="Receipts appear here automatically once a payment has been verified."
            icon={<ReceiptIcon className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <DataTable
            columns={columns}
            data={items}
            loading={receiptsQuery.isLoading}
            getRowKey={(r) => r.id}
          />
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </CitizenLayout>
  );
}
