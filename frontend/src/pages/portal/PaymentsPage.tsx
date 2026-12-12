import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Download, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState, ErrorState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { assessmentService } from '../../services/assessment.service';
import { paymentService, type CreateOrderResponse } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { receiptService } from '../../services/receipt.service';
import type { Receipt } from '../../types/portal';
import { formatCurrency } from '../../utils/formatters';
import { loadRazorpayCheckoutScript } from '../../utils/razorpay';

export function PaymentsPage() {
  const upiId = 'pvjagath48@okicici';
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { notify } = useToast();

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    searchParams.get('assessmentId') ?? '',
  );
  const [mode, setMode] = useState<'simulated' | 'razorpay' | 'upi'>('simulated');
  const [modeInitialized, setModeInitialized] = useState(false);
  const [activeOrder, setActiveOrder] = useState<CreateOrderResponse | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const completedRef = useRef(false);
  const [paymentOutcome, setPaymentOutcome] = useState<{
    status: 'verified' | 'failed' | 'cancelled';
    message: string;
    receipt?: Receipt | null;
  } | null>(null);

  const gatewayConfigQuery = useQuery({
    queryKey: ['payment-gateway-config'],
    queryFn: ({ signal }) => paymentService.getConfig(signal),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: ({ signal }) => assessmentService.list(1, 100, signal),
  });

  const propertiesQuery = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: ({ signal }) => propertyService.list(1, 100, signal),
  });

  useEffect(() => {
    if (!modeInitialized && gatewayConfigQuery.data) {
      if (gatewayConfigQuery.data.razorpayEnabled) {
        setMode('razorpay');
      } else if (gatewayConfigQuery.data.simulatedPaymentsEnabled !== false) {
        setMode('simulated');
      } else {
        setMode('razorpay');
      }
      setModeInitialized(true);
    }
  }, [gatewayConfigQuery.data, modeInitialized]);

  const propertyMap = useMemo(
    () => new Map((propertiesQuery.data?.items ?? []).map((p) => [p.id, p])),
    [propertiesQuery.data?.items],
  );

  const payableAssessments = useMemo(
    () =>
      (assessmentsQuery.data?.items ?? []).filter(
        (a) => Number(a.outstanding_amount) > 0 && a.status !== 'cancelled',
      ),
    [assessmentsQuery.data?.items],
  );

  useEffect(() => {
    if (!selectedAssessmentId && payableAssessments[0]) {
      setSelectedAssessmentId(payableAssessments[0].id);
    }
  }, [selectedAssessmentId, payableAssessments]);

  const selectedAssessment = payableAssessments.find((a) => a.id === selectedAssessmentId);
  const selectedProperty = selectedAssessment
    ? propertyMap.get(selectedAssessment.property_id)
    : undefined;
  const upiUri = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiId,
      pn: 'Jagath Gowda',
      cu: 'INR',
    });
    if (selectedAssessment) {
      params.set('am', Number(selectedAssessment.outstanding_amount).toFixed(2));
      params.set('tn', `NIVARA ${selectedAssessment.assessment_number}`);
    }
    return `upi://pay?${params.toString()}`;
  }, [upiId, selectedAssessment]);
  const upiQrUrl = `https://quickchart.io/qr?size=320&margin=2&text=${encodeURIComponent(upiUri)}`;

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      paymentId: string;
      gatewayOrderId: string;
      gatewayPaymentId: string;
      gatewaySignature: string;
      paymentMethod?: string;
    }) => paymentService.verify(payload),
    onSuccess: (res) => {
      setActiveOrder(null);
      setIsCheckoutOpen(false);
      setPaymentOutcome({
        status: 'verified',
        message: 'Payment verified server-side and digital receipt issued.',
        receipt: res.receipt,
      });
      void queryClient.invalidateQueries({ queryKey: ['citizen-assessments'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-receipts'] });
      notify({ tone: 'success', title: 'Payment Verified' });
    },
    onError: (err) => {
      setActiveOrder(null);
      setIsCheckoutOpen(false);
      const message =
        err instanceof ApiError
          ? err.message
          : 'Network interruption or signature mismatch while verifying payment.';
      setPaymentOutcome({ status: 'failed', message });
      notify({ tone: 'error', title: 'Verification Failed', description: message });
    },
  });

  const openRazorpayCheckout = async (order: CreateOrderResponse) => {
    const publicKey =
      order.checkout?.keyId ||
      order.gatewayKeyId ||
      gatewayConfigQuery.data?.keyId ||
      (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined) ||
      '';

    if (!publicKey) {
      setIsCheckoutOpen(false);
      setPaymentOutcome({
        status: 'failed',
        message: 'Public Razorpay Key ID is unavailable. Check backend configuration.',
      });
      return;
    }

    const scriptLoaded = await loadRazorpayCheckoutScript();
    if (!scriptLoaded || typeof window.Razorpay !== 'function') {
      setIsCheckoutOpen(false);
      setPaymentOutcome({
        status: 'failed',
        message:
          'Unable to load Razorpay Checkout due to a network interruption or browser block. Please retry.',
      });
      notify({
        tone: 'error',
        title: 'Checkout Unavailable',
        description: 'Could not initialize Razorpay Checkout SDK.',
      });
      return;
    }

    completedRef.current = false;
    setIsCheckoutOpen(true);

    const amountPaise =
      order.checkout?.amountPaise ?? Math.round(Number(order.payment.amount) * 100);

    const rzp = new window.Razorpay({
      key: publicKey,
      amount: amountPaise,
      currency: order.checkout?.currency ?? 'INR',
      name: 'NIVARA Property Tax',
      description: `${selectedProperty?.property_number ?? selectedAssessment?.assessment_number ?? 'Property Tax'} · FY ${selectedAssessment?.financial_year ?? ''}`,
      order_id: order.checkout?.orderId ?? order.payment.gateway_order_id,
      prefill: {
        name: user?.full_name ?? '',
        email: user?.email ?? '',
        contact: user?.phone ?? '',
      },
      notes: {
        assessmentId: order.payment.assessment_id,
        propertyNumber: selectedProperty?.property_number ?? '',
      },
      theme: {
        color: '#00E58A',
      },
      modal: {
        escape: true,
        backdropclose: false,
        ondismiss: () => {
          if (!completedRef.current) {
            setIsCheckoutOpen(false);
            setActiveOrder(null);
            setPaymentOutcome({
              status: 'cancelled',
              message:
                'Razorpay Checkout popup was closed before completion. Your assessment balance remains unchanged.',
            });
            notify({ tone: 'warning', title: 'Checkout Cancelled' });
          }
        },
      },
      handler: (response) => {
        completedRef.current = true;
        verifyMutation.mutate({
          paymentId: order.payment.id,
          gatewayOrderId: response.razorpay_order_id,
          gatewayPaymentId: response.razorpay_payment_id,
          gatewaySignature: response.razorpay_signature,
          paymentMethod: 'razorpay',
        });
      },
    });

    rzp.on('payment.failed', (failure) => {
      completedRef.current = true;
      setIsCheckoutOpen(false);
      setActiveOrder(null);
      const description =
        failure?.error?.description ??
        failure?.error?.reason ??
        'Gateway payment failed or was declined.';
      setPaymentOutcome({ status: 'failed', message: description });
      notify({ tone: 'error', title: 'Payment Failed', description });
    });

    rzp.open();
  };

  const createOrderMutation = useMutation({
    mutationFn: () => {
      if (!selectedAssessment) throw new Error('Select an eligible tax assessment first');
      const idempotencyKey = `ui-${selectedAssessment.id.slice(0, 8)}-${Date.now()}`;
      return paymentService.createOrder({
        assessmentId: selectedAssessment.id,
        mode: mode === 'razorpay' ? 'razorpay' : 'simulated',
        idempotencyKey,
      });
    },
    onSuccess: (order) => {
      setActiveOrder(order);
      setPaymentOutcome(null);
      if (!order.isSimulated) {
        void openRazorpayCheckout(order);
      }
    },
    onError: (err) => {
      setIsCheckoutOpen(false);
      notify({
        tone: 'error',
        title: 'Order Creation Failed',
        description: err instanceof ApiError ? err.message : 'Unable to initiate payment order.',
      });
    },
  });

  const handleSimulateCancel = () => {
    setActiveOrder(null);
    setPaymentOutcome({
      status: 'cancelled',
      message:
        'Payment was cancelled before completion. Your assessment balance remains unchanged.',
    });
    notify({ tone: 'warning', title: 'Payment Cancelled' });
  };

  const gatewayConfig = gatewayConfigQuery.data;
  const isBusy = createOrderMutation.isPending || isCheckoutOpen || verifyMutation.isPending;

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'Payments' }]}
      headerActions={
        <OutlineButton size="sm" onClick={() => navigate('/payments/history')}>
          Payment History
        </OutlineButton>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="type-h1 text-[var(--color-text-primary)]">Pay Property Tax</h1>
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
              All payable balances, gateway orders, and payment signatures are validated server-side
              in INR.
            </p>
          </div>
          <Link
            to="/payments/history"
            className="type-body-sm font-medium text-[var(--color-emerald-primary)] hover:underline"
          >
            View Payment History &rarr;
          </Link>
        </div>

        {assessmentsQuery.isError ? (
          <ErrorState
            title="Unable to load payable assessments"
            onRetry={() => void assessmentsQuery.refetch()}
          />
        ) : payableAssessments.length === 0 && !assessmentsQuery.isLoading ? (
          <EmptyState
            title="No Outstanding Tax Dues"
            description="All your current tax assessments are settled."
            icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
            action={
              <OutlineButton size="sm" onClick={() => navigate('/receipts')}>
                View Receipts
              </OutlineButton>
            }
          />
        ) : (
          <PremiumCard interactive={false} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Select Outstanding Assessment"
                value={selectedAssessmentId}
                disabled={isBusy}
                onChange={(e) => {
                  setSelectedAssessmentId(e.target.value);
                  setActiveOrder(null);
                  setPaymentOutcome(null);
                }}
                options={payableAssessments.map((a) => {
                  const prop = propertyMap.get(a.property_id);
                  return {
                    label: `${prop?.property_number ?? a.assessment_number} · FY ${a.financial_year} (${formatCurrency(Number(a.outstanding_amount))})`,
                    value: a.id,
                  };
                })}
              />

              <Select
                label="Payment Mode"
                value={mode}
                disabled={isBusy}
                onChange={(e) => {
                  setMode(e.target.value as 'simulated' | 'razorpay' | 'upi');
                  setActiveOrder(null);
                  setPaymentOutcome(null);
                }}
                options={[
                  ...(gatewayConfig?.simulatedPaymentsEnabled !== false
                    ? [{ label: 'Simulated Academic Demo Mode', value: 'simulated' }]
                    : []),
                  {
                    label: gatewayConfig?.razorpayEnabled
                      ? `Razorpay Checkout (${gatewayConfig.razorpayMode === 'live' ? 'Live Mode' : 'Test Mode'})`
                      : 'Razorpay Gateway (Requires Server Keys)',
                    value: 'razorpay',
                  },
                  { label: 'UPI QR — pvjagath48@okicici', value: 'upi' },
                ]}
              />
            </div>

            {mode === 'upi' ? (
              <div className="flex flex-col items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-bg-secondary)] p-5 text-center sm:flex-row sm:text-left">
                <img
                  src={upiQrUrl}
                  alt="UPI QR code for Jagath Gowda"
                  className="h-52 w-52 rounded-[var(--radius-md)] bg-white p-2"
                  loading="lazy"
                />
                <div className="space-y-2">
                  <h3 className="type-h4 text-[var(--color-text-primary)]">Scan to Pay with UPI</h3>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    Scan with any UPI app and pay the exact outstanding amount shown above.
                  </p>
                  <p className="font-mono text-sm text-[var(--color-emerald-primary)]">{upiId}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Manual UPI payments require municipal verification before a receipt is issued.
                  </p>
                </div>
              </div>
            ) : mode === 'simulated' ? (
              <Alert
                tone="warning"
                title="Simulated Academic Demonstration Mode"
                description="Simulated payments are clearly flagged in the database and receipts, and never represent real financial settlements."
              />
            ) : gatewayConfig && !gatewayConfig.razorpayEnabled ? (
              <Alert
                tone="warning"
                title="Razorpay Gateway Keys Not Configured"
                description="Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, and RAZORPAY_MODE=test on the backend to enable Razorpay Checkout."
              />
            ) : (
              <Alert
                tone="info"
                title={`Razorpay Secure Gateway (${gatewayConfig?.razorpayMode === 'live' ? 'Live Mode' : 'Test Mode'})`}
                description="Your transaction uses backend-computed INR orders and cryptographic HMAC-SHA256 verification. NIVARA never stores card details."
              />
            )}

            {selectedAssessment && (
              <div className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <span className="text-xs text-[var(--color-text-muted)]">Property Number</span>
                    <p className="mt-1 font-mono text-sm text-[var(--color-text-primary)]">
                      {selectedProperty?.property_number ?? selectedAssessment.assessment_number}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-text-muted)]">Financial Year</span>
                    <p className="mt-1 font-medium text-[var(--color-text-primary)]">
                      {selectedAssessment.financial_year}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      Outstanding Amount
                    </span>
                    <p className="mt-1 font-mono text-sm text-[var(--color-text-primary)]">
                      {formatCurrency(Number(selectedAssessment.outstanding_amount))}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      Payment Amount (INR)
                    </span>
                    <p className="mt-1 text-lg font-bold text-[var(--color-emerald-primary)]">
                      {formatCurrency(Number(selectedAssessment.outstanding_amount))}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[var(--color-emerald-primary)]" />
                    256-bit TLS + server-side signature &amp; webhook confirmation · Due{' '}
                    {selectedAssessment.due_date}
                  </span>
                  <span>Currency: INR</span>
                </div>
              </div>
            )}

            {!activeOrder ? (
              mode !== 'upi' ? (
                <div className="flex justify-end">
                  <LoadingButton
                    loading={isBusy}
                    loadingText={
                      isCheckoutOpen ? 'Awaiting Razorpay Checkout...' : 'Creating order...'
                    }
                    disabled={
                      !selectedAssessment ||
                      isBusy ||
                      (mode === 'razorpay' && gatewayConfig?.razorpayEnabled === false)
                    }
                    onClick={() => createOrderMutation.mutate()}
                  >
                    {mode === 'razorpay' ? 'Pay Now' : 'Proceed to Payment Order'}
                  </LoadingButton>
                </div>
              ) : null
            ) : (
              <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-emerald-border)] bg-[var(--color-bg-secondary)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="type-label text-[var(--color-text-primary)]">
                      Order Ready:{' '}
                      <span className="font-mono">{activeOrder.payment.gateway_order_id}</span>
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Amount: {formatCurrency(Number(activeOrder.payment.amount))} ·{' '}
                      {activeOrder.isSimulated ? 'Simulated Demo Order' : 'Razorpay Order'}
                    </p>
                  </div>
                  <StatusBadge status={activeOrder.payment.status} />
                </div>

                {activeOrder.simulatedCheckout ? (
                  <div className="flex flex-wrap gap-3">
                    <LoadingButton
                      loading={verifyMutation.isPending}
                      loadingText="Verifying..."
                      onClick={() =>
                        verifyMutation.mutate({
                          paymentId: activeOrder.payment.id,
                          gatewayOrderId: activeOrder.payment.gateway_order_id,
                          gatewayPaymentId: activeOrder.simulatedCheckout!.samplePaymentId,
                          gatewaySignature: activeOrder.simulatedCheckout!.sampleSignature,
                          paymentMethod: 'simulated_demo',
                        })
                      }
                    >
                      Complete Simulated Verification
                    </LoadingButton>
                    <OutlineButton
                      disabled={verifyMutation.isPending}
                      onClick={() =>
                        verifyMutation.mutate({
                          paymentId: activeOrder.payment.id,
                          gatewayOrderId: activeOrder.payment.gateway_order_id,
                          gatewayPaymentId: activeOrder.simulatedCheckout!.samplePaymentId,
                          gatewaySignature: 'invalid-signature-test',
                          paymentMethod: 'simulated_demo',
                        })
                      }
                    >
                      Simulate Failed Verification
                    </OutlineButton>
                    <OutlineButton
                      disabled={verifyMutation.isPending}
                      onClick={handleSimulateCancel}
                    >
                      Cancel Payment
                    </OutlineButton>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      {verifyMutation.isPending
                        ? 'Verifying Razorpay signature with NIVARA backend...'
                        : 'Razorpay Checkout window is active for order completion.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <LoadingButton
                        size="sm"
                        loading={verifyMutation.isPending}
                        disabled={isCheckoutOpen}
                        onClick={() => void openRazorpayCheckout(activeOrder)}
                      >
                        Reopen Razorpay Checkout
                      </LoadingButton>
                      <OutlineButton
                        size="sm"
                        disabled={verifyMutation.isPending}
                        onClick={handleSimulateCancel}
                      >
                        Cancel
                      </OutlineButton>
                    </div>
                  </div>
                )}
              </div>
            )}

            {paymentOutcome && (
              <div
                role="status"
                className={`rounded-[var(--radius-md)] border p-5 ${
                  paymentOutcome.status === 'verified'
                    ? 'border-[var(--color-success)]/40 bg-[var(--color-success-bg)]'
                    : paymentOutcome.status === 'failed'
                      ? 'border-[var(--color-error)]/40 bg-[var(--color-error-bg)]'
                      : 'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {paymentOutcome.status === 'verified' ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-[var(--color-success)]" />
                    ) : paymentOutcome.status === 'failed' ? (
                      <XCircle className="mt-0.5 h-5 w-5 text-[var(--color-error)]" />
                    ) : (
                      <ShieldAlert className="mt-0.5 h-5 w-5 text-[var(--color-warning)]" />
                    )}
                    <div>
                      <p className="type-label text-[var(--color-text-primary)] capitalize">
                        Payment {paymentOutcome.status}
                      </p>
                      <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                        {paymentOutcome.message}
                      </p>
                    </div>
                  </div>

                  {paymentOutcome.receipt && (
                    <div className="flex flex-wrap gap-2">
                      <OutlineButton
                        size="sm"
                        onClick={() => navigate(`/receipts/${paymentOutcome.receipt!.id}`)}
                      >
                        View Receipt
                      </OutlineButton>
                      <PrimaryButton
                        size="sm"
                        leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
                        onClick={() =>
                          void receiptService.downloadPdf(
                            paymentOutcome.receipt!.id,
                            paymentOutcome.receipt!.receipt_number,
                          )
                        }
                      >
                        Download PDF
                      </PrimaryButton>
                    </div>
                  )}
                </div>
              </div>
            )}
          </PremiumCard>
        )}
      </div>
    </CitizenLayout>
  );
}
