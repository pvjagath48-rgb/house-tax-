import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, Upload, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { assessmentService } from '../../services/assessment.service';
import { paymentService } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { formatCurrency } from '../../utils/formatters';

export function PaymentsPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [assessmentId, setAssessmentId] = useState(params.get('assessmentId') ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    transactionReference: '',
    paymentDate: new Date().toISOString().slice(0, 16),
    paymentApp: 'google_pay',
    remarks: '',
  });
  const config = useQuery({
    queryKey: ['payment-gateway-config'],
    queryFn: () => paymentService.getConfig(),
  });
  const assessments = useQuery({
    queryKey: ['citizen-assessments'],
    queryFn: () => assessmentService.list(1, 100),
  });
  const properties = useQuery({
    queryKey: ['citizen-properties'],
    queryFn: () => propertyService.list(1, 100),
  });
  const payable = useMemo(
    () =>
      (assessments.data?.items ?? []).filter(
        (a) => Number(a.outstanding_amount) > 0 && a.status !== 'cancelled',
      ),
    [assessments.data?.items],
  );
  useEffect(() => {
    if (!assessmentId && payable[0]) setAssessmentId(payable[0].id);
  }, [assessmentId, payable]);
  const assessment = payable.find((a) => a.id === assessmentId);
  const property = properties.data?.items.find((p) => p.id === assessment?.property_id);
  const submit = useMutation({
    mutationFn: () =>
      paymentService.submitUpi({
        assessmentId,
        transactionReference: form.transactionReference,
        amount: Number(assessment?.outstanding_amount),
        paymentDate: new Date(form.paymentDate).toISOString(),
        paymentApp: form.paymentApp as 'google_pay' | 'phonepe' | 'paytm' | 'bhim' | 'other',
        remarks: form.remarks || undefined,
      }),
    onSuccess: () => {
      setSubmitted(true);
      notify({ tone: 'success', title: 'Payment details submitted' });
      void queryClient.invalidateQueries({ queryKey: ['citizen-payments'] });
    },
  });
  const qrUrl = config.data?.upiQr?.assetUrl ?? '/assets/upi-payment-qr.png';
  const [qrFailed, setQrFailed] = useState(false);
  useEffect(() => setQrFailed(false), [qrUrl]);
  const copyReference = async () => {
    if (assessment) {
      await navigator.clipboard.writeText(assessment.assessment_number);
      notify({ tone: 'success', title: 'Assessment reference copied' });
    }
  };
  return (
    <CitizenLayout breadcrumbs={[{ label: 'Payments' }]}>
      <div className="space-y-6">
        <div>
          <p className="type-eyebrow text-[var(--color-emerald-primary)]">SECURE COLLECTIONS</p>
          <h1 className="type-h2 text-[var(--color-text-primary)]">UPI QR Payment</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Pay externally using the designated QR, then submit your UTR for manual administrator
            verification.
          </p>
        </div>
        {submitted && (
          <Alert
            tone="success"
            title="Payment awaiting verification"
            description="Your payment details have been submitted successfully. Your payment is awaiting administrator verification. It will not be counted as collected until approved."
          />
        )}
        {!submitted && (
          <>
            <PremiumCard className="p-5">
              <Select
                label="Select outstanding assessment"
                value={assessmentId}
                onChange={(e) => setAssessmentId(e.target.value)}
                options={payable.map((a) => ({
                  label: `${a.assessment_number} · ${formatCurrency(Number(a.outstanding_amount))}`,
                  value: a.id,
                }))}
              />
              {assessment && (
                <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <span className="text-[var(--color-text-muted)]">Property</span>
                    <p className="font-mono">{property?.property_number ?? '—'}</p>
                  </div>
                  <div>
                    <span className="text-[var(--color-text-muted)]">Financial year</span>
                    <p>{assessment.financial_year}</p>
                  </div>
                  <div>
                    <span className="text-[var(--color-text-muted)]">Due date</span>
                    <p>{new Date(assessment.due_date).toLocaleDateString('en-IN')}</p>
                  </div>
                  <div>
                    <span className="text-[var(--color-text-muted)]">Current payable</span>
                    <p className="font-mono text-lg text-[var(--color-emerald-primary)]">
                      {formatCurrency(Number(assessment.outstanding_amount))}
                    </p>
                  </div>
                </div>
              )}
            </PremiumCard>
            {assessment && (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
                <PremiumCard className="p-5">
                  <div className="mb-4">
                    <p className="type-eyebrow text-[var(--color-emerald-primary)]">
                      UPI QR PAYMENT
                    </p>
                    <h2 className="type-h3 text-[var(--color-text-primary)]">Scan and Pay</h2>
                  </div>
                  <div className="mx-auto max-w-sm rounded-3xl bg-white p-5">
                    {qrFailed ? (
                      <div className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 px-6 text-center text-slate-600">
                        <p className="text-lg font-semibold">QR code unavailable</p>
                        <p className="mt-2 text-sm">
                          The administrator payment QR has not been uploaded or could not be loaded.
                        </p>
                        <button
                          type="button"
                          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
                          onClick={() => setQrFailed(false)}
                        >
                          Try again
                        </button>
                      </div>
                    ) : (
                      <img
                        src={qrUrl}
                        alt="Designated NIVARA UPI payment QR"
                        className="aspect-square w-full object-contain"
                        loading="eager"
                        decoding="async"
                        onError={() => setQrFailed(true)}
                      />
                    )}
                    <p className="mt-3 text-center text-sm text-slate-600">
                      NIVARA designated UPI account
                    </p>
                  </div>
                  <p className="mt-4 text-center text-2xl font-semibold text-[var(--color-text-primary)]">
                    Enter exactly {formatCurrency(Number(assessment.outstanding_amount))}
                  </p>
                  <p className="mt-2 text-center text-sm text-[var(--color-text-secondary)]">
                    Scan with Google Pay, PhonePe, Paytm, BHIM, or another UPI app. Static QR codes
                    do not transfer or verify the amount automatically.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <a
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm"
                      href={qrUrl}
                      download="nivara-upi-payment-qr.png"
                    >
                      <Download className="h-4 w-4" />
                      Download QR
                    </a>
                    <button
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm"
                      onClick={copyReference}
                    >
                      <Copy className="h-4 w-4" />
                      Copy assessment ref
                    </button>
                  </div>
                </PremiumCard>
                <PremiumCard className="p-5">
                  <h2 className="type-h3 text-[var(--color-text-primary)]">
                    I have completed payment
                  </h2>
                  <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                    Submit the bank-generated UTR. An administrator will check the receiving account
                    before approval.
                  </p>
                  <div className="mt-5 space-y-4">
                    <label className="block text-sm">
                      UPI transaction reference / UTR
                      <input
                        className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                        value={form.transactionReference}
                        onChange={(e) => setForm({ ...form, transactionReference: e.target.value })}
                        placeholder="Enter UTR"
                      />
                    </label>
                    <label className="block text-sm">
                      Amount paid
                      <input
                        className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                        value={formatCurrency(Number(assessment.outstanding_amount))}
                        readOnly
                      />
                    </label>
                    <label className="block text-sm">
                      Payment date
                      <input
                        type="datetime-local"
                        className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                        value={form.paymentDate}
                        onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                      />
                    </label>
                    <Select
                      label="Payment application"
                      value={form.paymentApp}
                      onChange={(e) => setForm({ ...form, paymentApp: e.target.value })}
                      options={[
                        { value: 'google_pay', label: 'Google Pay' },
                        { value: 'phonepe', label: 'PhonePe' },
                        { value: 'paytm', label: 'Paytm' },
                        { value: 'bhim', label: 'BHIM' },
                        { value: 'other', label: 'Other' },
                      ]}
                    />
                    <label className="block text-sm">
                      Remarks (optional)
                      <textarea
                        className="mt-1 min-h-20 w-full rounded-lg border border-white/10 bg-black/20 p-3"
                        value={form.remarks}
                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                      />
                    </label>
                    <p className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                      <Upload className="h-4 w-4" />
                      Proof upload is reserved for the private storage endpoint.
                    </p>
                    <LoadingButton
                      loading={submit.isPending}
                      disabled={!form.transactionReference || submit.isPending}
                      onClick={() => submit.mutate()}
                      className="w-full"
                    >
                      Submit for verification
                    </LoadingButton>
                    {submit.isError && (
                      <p className="text-sm text-red-400">
                        Unable to submit these details. Check the UTR and amount, then try again.
                      </p>
                    )}
                  </div>
                </PremiumCard>
              </div>
            )}
          </>
        )}
        {!assessment && !assessments.isLoading && (
          <PremiumCard className="p-8 text-center">
            <XCircle className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
            <p className="mt-3 text-[var(--color-text-primary)]">
              No outstanding assessments are available for payment.
            </p>
          </PremiumCard>
        )}
      </div>
    </CitizenLayout>
  );
}
