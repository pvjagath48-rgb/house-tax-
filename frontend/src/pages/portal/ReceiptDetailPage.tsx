import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BrandMark } from '../../components/common/BrandMark';
import { Alert } from '../../components/feedback/Alert';
import { ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { receiptService } from '../../services/receipt.service';
import { formatCurrency } from '../../utils/formatters';

export function ReceiptDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [downloading, setDownloading] = useState(false);

  const receiptQuery = useQuery({
    queryKey: ['citizen-receipt', id],
    queryFn: ({ signal }) => receiptService.getById(id, signal),
    enabled: Boolean(id),
  });

  const receipt = receiptQuery.data;
  const snap = (receipt?.receipt_snapshot ?? {}) as Record<string, unknown>;

  const handleDownload = async () => {
    if (!receipt) return;
    setDownloading(true);
    try {
      await receiptService.downloadPdf(receipt.id, receipt.receipt_number);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'PDF Download Failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate PDF.',
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <CitizenLayout
      breadcrumbs={[
        { label: 'Citizen Portal', to: '/dashboard' },
        { label: 'Receipts', to: '/receipts' },
        { label: receipt?.receipt_number ?? 'Preview' },
      ]}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <OutlineButton
            size="sm"
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/receipts')}
          >
            Back to Receipts
          </OutlineButton>

          {receipt && (
            <LoadingButton
              size="sm"
              loading={downloading}
              loadingText="Generating PDF..."
              leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleDownload()}
            >
              Download PDF Receipt
            </LoadingButton>
          )}
        </div>

        {receiptQuery.isLoading ? (
          <PremiumCard interactive={false}>
            <SkeletonLoader lines={5} />
          </PremiumCard>
        ) : receiptQuery.isError || !receipt ? (
          <ErrorState
            title="Receipt Unavailable"
            description="Could not load this receipt or you are not authorized to view it."
            onRetry={() => void receiptQuery.refetch()}
          />
        ) : (
          <PremiumCard interactive={false} className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-5">
              <BrandMark size="md" withTagline />
              <div className="text-right">
                <p className="font-mono text-sm font-bold text-[var(--color-emerald-primary)]">
                  {receipt.receipt_number}
                </p>
                <div className="mt-1 flex justify-end">
                  <StatusBadge status={receipt.transaction_status} />
                </div>
              </div>
            </div>

            {receipt.is_simulated && (
              <Alert
                tone="warning"
                title="SIMULATED DEMONSTRATION RECEIPT"
                description="This transaction was completed in simulated demonstration mode and is not a real financial settlement."
              />
            )}

            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Payment Reference</dt>
                <dd className="mt-1 font-mono text-[var(--color-text-primary)]">
                  {receipt.payment_reference}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Payment Date</dt>
                <dd className="mt-1 text-[var(--color-text-primary)]">
                  {new Date(receipt.payment_date).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Citizen</dt>
                <dd className="mt-1 text-[var(--color-text-primary)]">
                  {String(snap.citizenName ?? 'Citizen')} ({String(snap.citizenEmail ?? '')})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Property</dt>
                <dd className="mt-1 text-[var(--color-text-primary)]">
                  {String(snap.propertyNumber ?? '—')} · {String(snap.propertyAddress ?? '')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Financial Year</dt>
                <dd className="mt-1 text-[var(--color-text-primary)]">{receipt.financial_year}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)]">Amount Paid</dt>
                <dd className="mt-1 text-lg font-bold text-[var(--color-emerald-primary)]">
                  {formatCurrency(Number(receipt.amount_paid))}
                </dd>
              </div>
            </dl>

            <div className="border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-muted)]">
              Project Notice: NIVARA is an independent digital property tax management platform.
              Receipts generated by this platform are for platform demonstration and record-keeping
              only and do not constitute official municipal government tax receipts.
            </div>
          </PremiumCard>
        )}
      </div>
    </CitizenLayout>
  );
}
