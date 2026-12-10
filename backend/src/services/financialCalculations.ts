import { Decimal } from 'decimal.js';
import type {
  PaymentRecord,
  PaymentRefundRecord,
  TaxAssessmentRecord,
} from '../types/domain.js';
import { isTimestampInUtcWindow } from '../utils/dateRange.js';
import { paiseToRupees, toPaise } from '../utils/money.js';

export const CAPTURED_PAYMENT_STATUSES = new Set<string>([
  'verified',
  'partially_refunded',
  'refunded',
]);

export interface AssessmentBalanceResult {
  assessmentId: string;
  totalPayablePaise: number;
  grossCapturedPaise: number;
  processedRefundPaise: number;
  netPaidPaise: number;
  outstandingPaise: number;
}

export interface FinancialTotalsPaise {
  assessedPaise: number;
  grossCollectionsPaise: number;
  refundsPaise: number;
  netCollectionsPaise: number;
  outstandingPaise: number;
  collectionEfficiency: number;
}

export function isCapturedPaymentStatus(status: string): boolean {
  return CAPTURED_PAYMENT_STATUSES.has(status);
}

/**
 * Computes effective processed refund in paise for a single payment,
 * preferring explicit `payment_refunds` rows (`status === 'processed'`),
 * and falling back to `payment.refunded_amount` or full amount if `status === 'refunded'`.
 */
export function computePaymentRefundedPaise(
  payment: Pick<PaymentRecord, 'id' | 'amount' | 'status' | 'refunded_amount'>,
  refundsByPaymentId: Map<string, PaymentRefundRecord[]>,
  window?: { startUtcIso?: string; endUtcIso?: string },
): number {
  if (!isCapturedPaymentStatus(payment.status)) {
    return 0;
  }

  const paymentPaise = toPaise(payment.amount);
  const rows = (refundsByPaymentId.get(payment.id) ?? []).filter((r) => r.status === 'processed');

  if (rows.length > 0) {
    let sumPaise = 0;
    for (const r of rows) {
      if (
        window?.startUtcIso ||
        window?.endUtcIso
      ) {
        const ts = r.processed_at ?? r.created_at;
        if (!isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso)) {
          continue;
        }
      }
      sumPaise += toPaise(r.amount);
    }
    return Math.min(paymentPaise, sumPaise);
  }

  // Fallback for payments marked refunded without separate payment_refunds ledger entries
  if (payment.status === 'refunded' || Number(payment.refunded_amount ?? 0) > 0) {
    const fallbackPaise =
      Number(payment.refunded_amount ?? 0) > 0
        ? toPaise(payment.refunded_amount!)
        : paymentPaise;
    return Math.min(paymentPaise, fallbackPaise);
  }

  return 0;
}

/**
 * Computes exact integer-paise financial balances for each valid (non-cancelled) assessment.
 */
export function computeAssessmentBalances(
  assessments: Array<
    Pick<TaxAssessmentRecord, 'id' | 'total_payable' | 'amount_paid' | 'outstanding_amount' | 'status'>
  >,
  payments: Array<
    Pick<
      PaymentRecord,
      'id' | 'assessment_id' | 'amount' | 'status' | 'refunded_amount' | 'verified_at' | 'created_at'
    >
  >,
  refunds: PaymentRefundRecord[],
): Map<string, AssessmentBalanceResult> {
  const refundsByPaymentId = new Map<string, PaymentRefundRecord[]>();
  for (const r of refunds) {
    const arr = refundsByPaymentId.get(r.payment_id) ?? [];
    arr.push(r);
    refundsByPaymentId.set(r.payment_id, arr);
  }

  const paymentsByAssessmentId = new Map<
    string,
    Array<
      Pick<
        PaymentRecord,
        'id' | 'assessment_id' | 'amount' | 'status' | 'refunded_amount' | 'verified_at' | 'created_at'
      >
    >
  >();
  for (const p of payments) {
    if (!isCapturedPaymentStatus(p.status)) continue;
    const arr = paymentsByAssessmentId.get(p.assessment_id) ?? [];
    arr.push(p);
    paymentsByAssessmentId.set(p.assessment_id, arr);
  }

  const results = new Map<string, AssessmentBalanceResult>();

  for (const a of assessments) {
    if (a.status === 'cancelled') continue;

    const totalPayablePaise = toPaise(a.total_payable);
    const capturedPayments = paymentsByAssessmentId.get(a.id) ?? [];

    let grossCapturedPaise = 0;
    let processedRefundPaise = 0;
    let netPaidPaise = 0;

    if (capturedPayments.length > 0) {
      for (const p of capturedPayments) {
        grossCapturedPaise += toPaise(p.amount);
        processedRefundPaise += computePaymentRefundedPaise(p, refundsByPaymentId);
      }
      netPaidPaise = Math.max(0, grossCapturedPaise - processedRefundPaise);
    } else {
      netPaidPaise = toPaise(a.amount_paid);
      grossCapturedPaise = netPaidPaise;
    }

    const outstandingPaise = Math.max(0, totalPayablePaise - netPaidPaise);
    results.set(a.id, {
      assessmentId: a.id,
      totalPayablePaise,
      grossCapturedPaise,
      processedRefundPaise,
      netPaidPaise,
      outstandingPaise,
    });
  }

  return results;
}

export function computeCollectionEfficiency(netPaise: number, assessedPaise: number): number {
  if (assessedPaise <= 0) return 0;
  return new Decimal(netPaise)
    .dividedBy(assessedPaise)
    .times(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toNumber();
}

export function computeFinancialTotals(params: {
  assessments: Array<
    Pick<TaxAssessmentRecord, 'id' | 'total_payable' | 'amount_paid' | 'outstanding_amount' | 'status'>
  >;
  payments: Array<
    Pick<
      PaymentRecord,
      'id' | 'assessment_id' | 'amount' | 'status' | 'refunded_amount' | 'verified_at' | 'created_at' | 'updated_at'
    >
  >;
  refunds: PaymentRefundRecord[];
  allPaymentsForAssessments?: Array<
    Pick<
      PaymentRecord,
      'id' | 'assessment_id' | 'amount' | 'status' | 'refunded_amount' | 'verified_at' | 'created_at'
    >
  >;
  refundWindow?: { startUtcIso?: string; endUtcIso?: string };
}): FinancialTotalsPaise {
  const validAssessments = params.assessments.filter((a) => a.status !== 'cancelled');
  const balances = computeAssessmentBalances(
    validAssessments,
    params.allPaymentsForAssessments ?? params.payments,
    params.refunds,
  );

  let assessedPaise = 0;
  let outstandingPaise = 0;
  for (const b of balances.values()) {
    assessedPaise += b.totalPayablePaise;
    outstandingPaise += b.outstandingPaise;
  }

  const refundsByPaymentId = new Map<string, PaymentRefundRecord[]>();
  for (const r of params.refunds) {
    const arr = refundsByPaymentId.get(r.payment_id) ?? [];
    arr.push(r);
    refundsByPaymentId.set(r.payment_id, arr);
  }

  let grossCollectionsPaise = 0;
  let refundsPaise = 0;
  const accountedPaymentIds = new Set<string>();

  for (const p of params.payments) {
    if (!isCapturedPaymentStatus(p.status)) continue;
    accountedPaymentIds.add(p.id);
    grossCollectionsPaise += toPaise(p.amount);

    const hasRefundRows = (refundsByPaymentId.get(p.id) ?? []).some(
      (r) => r.status === 'processed',
    );
    if (!hasRefundRows) {
      refundsPaise += computePaymentRefundedPaise(p, refundsByPaymentId, params.refundWindow);
    }
  }

  // Count processed refunds in window (including refunds whose original payment was captured earlier)
  const scopedPaymentMap = new Map(
    (params.allPaymentsForAssessments ?? params.payments).map((p) => [p.id, p]),
  );
  const refundedSumByPayment = new Map<string, number>();

  for (const r of params.refunds) {
    if (r.status !== 'processed') continue;
    const parentPayment = scopedPaymentMap.get(r.payment_id);
    if (!parentPayment || !isCapturedPaymentStatus(parentPayment.status)) continue;
    if (params.refundWindow?.startUtcIso || params.refundWindow?.endUtcIso) {
      const ts = r.processed_at ?? r.created_at;
      if (!isTimestampInUtcWindow(ts, params.refundWindow.startUtcIso, params.refundWindow.endUtcIso)) {
        continue;
      }
    }
    const prev = refundedSumByPayment.get(r.payment_id) ?? 0;
    const maxPaise = toPaise(parentPayment.amount);
    refundedSumByPayment.set(r.payment_id, Math.min(maxPaise, prev + toPaise(r.amount)));
  }

  for (const paise of refundedSumByPayment.values()) {
    refundsPaise += paise;
  }

  const netCollectionsPaise = grossCollectionsPaise - refundsPaise;
  const collectionEfficiency = computeCollectionEfficiency(netCollectionsPaise, assessedPaise);

  return {
    assessedPaise,
    grossCollectionsPaise,
    refundsPaise,
    netCollectionsPaise,
    outstandingPaise,
    collectionEfficiency,
  };
}

export function totalsPaiseToRupees(totals: FinancialTotalsPaise) {
  return {
    assessedTax: paiseToRupees(totals.assessedPaise),
    grossCollections: paiseToRupees(totals.grossCollectionsPaise),
    totalRefunds: paiseToRupees(totals.refundsPaise),
    netCollections: paiseToRupees(totals.netCollectionsPaise),
    outstandingBalance: paiseToRupees(totals.outstandingPaise),
    collectionEfficiency: totals.collectionEfficiency,
  };
}
