import { Decimal } from 'decimal.js';
import { env } from '../config/env.js';
import { getSupabaseAdminClient, isCustomSupabaseGateway } from '../config/supabase.js';
import { analyticsRepository, type AnalyticsDataset } from '../repositories/analytics.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { TtlCoalescedCache } from '../utils/cache.js';
import {
  formatIsoInTimeZone,
  getPeriodKeyInTimeZone,
  isTimestampInUtcWindow,
  resolveDateWindow,
  type AnalyticsFilterInput,
  type ResolvedDateWindow,
} from '../utils/dateRange.js';
import { addMoney, paiseToRupees, roundMoney, toDecimal, toPaise } from '../utils/money.js';
import {
  computeAssessmentBalances,
  computeCollectionEfficiency,
  computeFinancialTotals,
  computePaymentRefundedPaise,
  isCapturedPaymentStatus,
  totalsPaiseToRupees,
} from './financialCalculations.js';

interface ScopedEntities {
  dataset: AnalyticsDataset;
  window: ResolvedDateWindow;
  properties: AnalyticsDataset['properties'];
  citizens: AnalyticsDataset['citizens'];
  assessments: AnalyticsDataset['assessments'];
  validAssessments: AnalyticsDataset['assessments'];
  payments: AnalyticsDataset['payments'];
  allPaymentsForScopedAssessments: AnalyticsDataset['payments'];
  refunds: AnalyticsDataset['refunds'];
}

function calculatePercentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return new Decimal(current - previous)
    .dividedBy(previous)
    .times(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toNumber();
}

function buildComparison(current: number, previous: number, label: string) {
  return {
    previousValue: previous,
    changePercent: calculatePercentChange(current, previous),
    label,
  };
}

function applyScopeToDataset(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterInput,
  window: ResolvedDateWindow,
): ScopedEntities {
  const propertiesAll = dataset.properties.filter((p) => {
    if (filters.wardId && p.ward_id !== filters.wardId) return false;
    if (filters.propertyType && p.property_type !== filters.propertyType) return false;
    return true;
  });

  const hasExplicitDateFilter = Boolean(
    filters.from || filters.to || filters.month || filters.quarter,
  );

  const propertiesInWindow =
    hasExplicitDateFilter && (window.startUtcIso || window.endUtcIso)
      ? propertiesAll.filter((p) =>
          isTimestampInUtcWindow(p.created_at, window.startUtcIso, window.endUtcIso),
        )
      : propertiesAll;

  const propertyIdsAll = new Set(propertiesAll.map((p) => p.id));

  const citizens = dataset.citizens.filter((c) => {
    if (filters.wardId && c.ward_id && c.ward_id !== filters.wardId) return false;
    if (hasExplicitDateFilter && (window.startUtcIso || window.endUtcIso)) {
      return isTimestampInUtcWindow(c.created_at, window.startUtcIso, window.endUtcIso);
    }
    return true;
  });

  // Assessments belonging to matching properties (ward/propertyType)
  const assessmentsForProps = dataset.assessments.filter((a) => {
    if (!propertyIdsAll.has(a.property_id)) return false;
    if (filters.financialYear && a.financial_year !== filters.financialYear) return false;
    if (filters.assessmentStatus && a.status !== filters.assessmentStatus) return false;
    // Apply date window on assessment creation when explicit date/month/quarter filters are used
    if (
      (filters.from || filters.to || filters.month || filters.quarter) &&
      (window.startUtcIso || window.endUtcIso)
    ) {
      if (!isTimestampInUtcWindow(a.created_at, window.startUtcIso, window.endUtcIso)) {
        return false;
      }
    }
    return true;
  });

  const validAssessments = assessmentsForProps.filter((a) => a.status !== 'cancelled');
  const assessmentIds = new Set(assessmentsForProps.map((a) => a.id));

  const allPaymentsForScopedAssessments = dataset.payments.filter((p) => {
    if (!assessmentIds.has(p.assessment_id)) return false;
    if (filters.paymentStatus && p.status !== filters.paymentStatus) return false;
    return true;
  });

  const paymentsInWindow = allPaymentsForScopedAssessments.filter((p) => {
    if (window.startUtcIso || window.endUtcIso) {
      const ts = isCapturedPaymentStatus(p.status) ? (p.verified_at ?? p.created_at) : p.created_at;
      return isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso);
    }
    return true;
  });

  const scopedPaymentIds = new Set(allPaymentsForScopedAssessments.map((p) => p.id));
  const refunds = dataset.refunds.filter((r) => scopedPaymentIds.has(r.payment_id));

  return {
    dataset,
    window,
    properties: propertiesInWindow,
    citizens,
    assessments: assessmentsForProps,
    validAssessments,
    payments: paymentsInWindow,
    allPaymentsForScopedAssessments,
    refunds,
  };
}

const shouldBypassAnalyticsCache = () => env.NODE_ENV === 'test' || isCustomSupabaseGateway();

const publicStatsCache = new TtlCoalescedCache<{
  registeredProperties: number;
  totalAssessments: number;
  taxesCollected: number;
  outstandingDues: number;
  currency: 'INR';
  updatedAt: string;
}>(15_000, 1, shouldBypassAnalyticsCache);

const analyticsDatasetCache = new TtlCoalescedCache<AnalyticsDataset>(
  30_000,
  32,
  shouldBypassAnalyticsCache,
);

// Dashboard cards are read-heavy and the same data is requested by several
// widgets at once. Cache and coalesce those requests briefly so a page switch
// does not repeatedly scan the same Supabase tables.
const dashboardCache = new TtlCoalescedCache<unknown>(
  30_000,
  64,
  shouldBypassAnalyticsCache,
);

function getCachedAnalyticsDataset(
  adminClient: ReturnType<typeof getSupabaseAdminClient>,
  dbFilters: { wardId?: string; propertyType?: string; financialYear?: string },
): Promise<AnalyticsDataset> {
  const key = `${dbFilters.wardId ?? '*'}:${dbFilters.propertyType ?? '*'}:${dbFilters.financialYear ?? '*'}`;
  return analyticsDatasetCache.getOrLoad(key, () =>
    analyticsRepository.loadAnalyticsDataset(adminClient, dbFilters),
  );
}

export function invalidateAnalyticsCache(): void {
  publicStatsCache.clear();
  analyticsDatasetCache.clear();
  dashboardCache.clear();
}

export const analyticsService = {
  async getPublicStatistics() {
    return publicStatsCache.getOrLoad('public-statistics', async () => {
      const adminClient = getSupabaseAdminClient();
      const [properties, assessments] = await Promise.all([
        analyticsRepository.listActivePropertiesSummary(adminClient),
        analyticsRepository.listAssessmentsSummary(adminClient),
      ]);

      let collected = toDecimal(0);
      let outstanding = toDecimal(0);
      for (const row of assessments) {
        collected = addMoney(collected, row.amount_paid);
        outstanding = addMoney(outstanding, row.outstanding_amount);
      }

      return {
        registeredProperties: properties.length,
        totalAssessments: assessments.length,
        taxesCollected: roundMoney(collected),
        outstandingDues: roundMoney(outstanding),
        currency: 'INR' as const,
        updatedAt: new Date().toISOString(),
      };
    });
  },

  async getOverview(dateRange?: { from?: string; to?: string }) {
    const key = `overview:${dateRange?.from ?? ''}:${dateRange?.to ?? ''}`;
    return dashboardCache.getOrLoad(key, async () => {
      const adminClient = getSupabaseAdminClient();
      const [totalCitizens, properties, assessments] = await Promise.all([
        analyticsRepository.countCitizens(adminClient),
        analyticsRepository.listActivePropertiesSummary(adminClient, dateRange),
        analyticsRepository.listAssessmentsSummary(adminClient, dateRange),
      ]);

    const approvedProperties = properties.filter(
      (p) => p.verification_status === 'approved',
    ).length;
    const pendingPropertyApprovals = properties.filter(
      (p) => p.verification_status === 'pending',
    ).length;

    let totalAssessedTax = toDecimal(0);
    let totalSuccessfulCollections = toDecimal(0);
    let outstandingTax = toDecimal(0);

    for (const row of assessments) {
      totalAssessedTax = addMoney(totalAssessedTax, row.total_payable);
      totalSuccessfulCollections = addMoney(totalSuccessfulCollections, row.amount_paid);
      outstandingTax = addMoney(outstandingTax, row.outstanding_amount);
    }

    const collectionPercentage = totalAssessedTax.gt(0)
      ? totalSuccessfulCollections
          .dividedBy(totalAssessedTax)
          .times(100)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toNumber()
      : 0;

      return {
        totalCitizens,
        totalProperties: properties.length,
        approvedProperties,
        pendingPropertyApprovals,
        totalAssessedTax: roundMoney(totalAssessedTax),
        totalSuccessfulCollections: roundMoney(totalSuccessfulCollections),
        outstandingTax: roundMoney(outstandingTax),
        collectionPercentage,
      };
    }) as Promise<{
      totalCitizens: number;
      totalProperties: number;
      approvedProperties: number;
      pendingPropertyApprovals: number;
      totalAssessedTax: number;
      totalSuccessfulCollections: number;
      outstandingTax: number;
      collectionPercentage: number;
    }>;
  },

  async getMonthlyCollections(dateRange?: { from?: string; to?: string }) {
    const key = `collections:${dateRange?.from ?? ''}:${dateRange?.to ?? ''}`;
    return dashboardCache.getOrLoad(key, async () => {
      const adminClient = getSupabaseAdminClient();
      const payments = await analyticsRepository.listVerifiedPayments(adminClient, dateRange);

      const byMonth = new Map<string, { total: Decimal; count: number }>();
      for (const payment of payments) {
        const month = (payment.verified_at ?? new Date().toISOString()).slice(0, 7);
        const current = byMonth.get(month) ?? { total: toDecimal(0), count: 0 };
        byMonth.set(month, {
          total: addMoney(current.total, payment.amount),
          count: current.count + 1,
        });
      }

      return Array.from(byMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, stats]) => ({
          month,
          totalCollected: roundMoney(stats.total),
          transactionCount: stats.count,
        }));
    }) as Promise<Array<{ month: string; totalCollected: number; transactionCount: number }>>;
  },

  async getPropertyDistribution(dateRange?: { from?: string; to?: string }) {
    const key = `property-dist:${dateRange?.from ?? ''}:${dateRange?.to ?? ''}`;
    return dashboardCache.getOrLoad(key, async () => {
      const adminClient = getSupabaseAdminClient();
      const properties = await analyticsRepository.listActivePropertiesSummary(
        adminClient,
        dateRange,
      );

      const byType: Record<string, number> = {};
      const byStatus: Record<string, number> = {};

      for (const prop of properties) {
        byType[prop.property_type] = (byType[prop.property_type] ?? 0) + 1;
        byStatus[prop.verification_status] = (byStatus[prop.verification_status] ?? 0) + 1;
      }

      return {
        total: properties.length,
        byPropertyType: Object.entries(byType).map(([propertyType, count]) => ({
          propertyType,
          count,
        })),
        byVerificationStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      };
    }) as Promise<{
      total: number;
      byPropertyType: Array<{ propertyType: string; count: number }>;
      byVerificationStatus: Array<{ status: string; count: number }>;
    }>;
  },

  async getWardBreakdown(dateRange?: { from?: string; to?: string }) {
    const key = `ward-breakdown:${dateRange?.from ?? ''}:${dateRange?.to ?? ''}`;
    return dashboardCache.getOrLoad(key, async () => {
      const adminClient = getSupabaseAdminClient();
      const [wards, properties, assessments] = await Promise.all([
        analyticsRepository.listWards(adminClient),
        analyticsRepository.listActivePropertiesSummary(adminClient, dateRange),
        analyticsRepository.listAssessmentsSummary(adminClient, dateRange),
      ]);

      const propertyToWard = new Map(properties.map((p) => [p.id, p.ward_id]));
      const wardStats = new Map<
        string,
        { propertyCount: number; assessed: Decimal; collected: Decimal; outstanding: Decimal }
      >();

      for (const ward of wards) {
        wardStats.set(ward.id, {
          propertyCount: 0,
          assessed: toDecimal(0),
          collected: toDecimal(0),
          outstanding: toDecimal(0),
        });
      }

      for (const prop of properties) {
        const entry = wardStats.get(prop.ward_id);
        if (entry) entry.propertyCount += 1;
      }

      for (const assess of assessments) {
        const wardId = propertyToWard.get(assess.property_id);
        if (!wardId) continue;
        const entry = wardStats.get(wardId);
        if (!entry) continue;
        entry.assessed = addMoney(entry.assessed, assess.total_payable);
        entry.collected = addMoney(entry.collected, assess.amount_paid);
        entry.outstanding = addMoney(entry.outstanding, assess.outstanding_amount);
      }

      return wards.map((ward) => {
        const entry = wardStats.get(ward.id)!;
        return {
          wardId: ward.id,
          wardCode: ward.code,
          wardName: ward.name,
          zone: ward.zone,
          propertyCount: entry.propertyCount,
          totalAssessed: roundMoney(entry.assessed),
          totalCollected: roundMoney(entry.collected),
          outstandingDues: roundMoney(entry.outstanding),
        };
      });
    }) as Promise<
      Array<{
        wardId: string;
        wardCode: string;
        wardName: string;
        zone: string;
        propertyCount: number;
        totalAssessed: number;
        totalCollected: number;
        outstandingDues: number;
      }>
    >;
  },

  async getRecentActivity(params: {
    page: number;
    limit: number;
    action?: string;
    actorId?: string;
    search?: string;
    from?: string;
    to?: string;
  }) {
    const adminClient = getSupabaseAdminClient();
    const result = await auditRepository.listRecent(adminClient, params);
    const actorIds = [...new Set(result.items.map((row) => row.actor_id))];
    const profilesRes = actorIds.length
      ? await adminClient.from('profiles').select('id, full_name, email').in('id', actorIds)
      : { data: [], error: null };
    const actorMap = new Map(
      ((profilesRes.data ?? []) as Array<{ id: string; full_name: string; email: string }>).map(
        (p) => [p.id, p],
      ),
    );
    return {
      total: result.total,
      items: result.items.map((row) => ({
        ...row,
        actor_name: actorMap.get(row.actor_id)?.full_name ?? 'Administrator',
        actor_email: actorMap.get(row.actor_id)?.email ?? '',
      })),
    };
  },

  // --- Phase 11 Advanced Analytics Engine ---

  async getAnalyticsBundle(
    filters: AnalyticsFilterInput & { granularity?: 'daily' | 'monthly' | 'yearly' } = {},
  ) {
    const adminClient = getSupabaseAdminClient();
    const dataset = await getCachedAnalyticsDataset(adminClient, {
      wardId: filters.wardId,
      propertyType: filters.propertyType,
    });

    const [overview, collections, wards, properties, payments, assessments, outstanding] =
      await Promise.all([
        this.getAdvancedOverview(filters, dataset),
        this.getAdvancedCollections(filters, dataset),
        this.getAdvancedWards(filters, dataset),
        this.getAdvancedProperties(filters, dataset),
        this.getAdvancedPayments(filters, dataset),
        this.getAdvancedAssessments(filters, dataset),
        this.getAdvancedOutstanding(filters, dataset),
      ]);

    return {
      overview,
      collections,
      wards,
      properties,
      payments,
      assessments,
      outstanding,
    };
  },

  async getAdvancedOverview(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));

    const currentScope = applyScopeToDataset(dataset, filters, window);
    const currentTotalsPaise = computeFinancialTotals({
      assessments: currentScope.validAssessments,
      payments: currentScope.payments,
      refunds: currentScope.refunds,
      allPaymentsForAssessments: currentScope.allPaymentsForScopedAssessments,
      refundWindow: {
        startUtcIso: window.startUtcIso,
        endUtcIso: window.endUtcIso,
      },
    });
    const currentFinancials = totalsPaiseToRupees(currentTotalsPaise);

    const totalRegisteredProperties = currentScope.properties.length;
    const totalVerifiedProperties = currentScope.properties.filter(
      (p) => p.verification_status === 'approved',
    ).length;
    const totalPendingProperties = currentScope.properties.filter(
      (p) => p.verification_status === 'pending',
    ).length;
    const totalRejectedProperties = currentScope.properties.filter(
      (p) => p.verification_status === 'rejected',
    ).length;
    const totalRegisteredCitizens = currentScope.citizens.length;

    let comparisons: Record<
      string,
      { previousValue: number; changePercent: number | null; label: string }
    > | null = null;

    if (window.previousWindow) {
      const prevFilters: AnalyticsFilterInput = {
        ...filters,
        from: window.previousWindow.fromDate,
        to: window.previousWindow.toDate,
        financialYear:
          filters.financialYear &&
          !filters.from &&
          !filters.to &&
          !filters.month &&
          !filters.quarter
            ? `${Number(filters.financialYear.split('-')[0]) - 1}-${Number(filters.financialYear.split('-')[0])}`
            : undefined,
        month: undefined,
        quarter: undefined,
      };
      const prevWindow: ResolvedDateWindow = {
        fromDate: window.previousWindow.fromDate,
        toDate: window.previousWindow.toDate,
        startUtcIso: window.previousWindow.startUtcIso,
        endUtcIso: window.previousWindow.endUtcIso,
        timezone: window.timezone,
      };
      const prevScope = applyScopeToDataset(dataset, prevFilters, prevWindow);
      const prevTotalsPaise = computeFinancialTotals({
        assessments: prevScope.validAssessments,
        payments: prevScope.payments,
        refunds: prevScope.refunds,
        allPaymentsForAssessments: prevScope.allPaymentsForScopedAssessments,
        refundWindow: {
          startUtcIso: prevWindow.startUtcIso,
          endUtcIso: prevWindow.endUtcIso,
        },
      });
      const prevFinancials = totalsPaiseToRupees(prevTotalsPaise);
      const lbl = window.previousWindow.label;

      comparisons = {
        totalRegisteredProperties: buildComparison(
          totalRegisteredProperties,
          prevScope.properties.length,
          lbl,
        ),
        totalVerifiedProperties: buildComparison(
          totalVerifiedProperties,
          prevScope.properties.filter((p) => p.verification_status === 'approved').length,
          lbl,
        ),
        totalPendingProperties: buildComparison(
          totalPendingProperties,
          prevScope.properties.filter((p) => p.verification_status === 'pending').length,
          lbl,
        ),
        totalAssessedTax: buildComparison(
          currentFinancials.assessedTax,
          prevFinancials.assessedTax,
          lbl,
        ),
        grossPaymentCollections: buildComparison(
          currentFinancials.grossCollections,
          prevFinancials.grossCollections,
          lbl,
        ),
        totalRefunds: buildComparison(
          currentFinancials.totalRefunds,
          prevFinancials.totalRefunds,
          lbl,
        ),
        netCollections: buildComparison(
          currentFinancials.netCollections,
          prevFinancials.netCollections,
          lbl,
        ),
        outstandingTaxBalance: buildComparison(
          currentFinancials.outstandingBalance,
          prevFinancials.outstandingBalance,
          lbl,
        ),
        collectionEfficiency: buildComparison(
          currentFinancials.collectionEfficiency,
          prevFinancials.collectionEfficiency,
          lbl,
        ),
        totalRegisteredCitizens: buildComparison(
          totalRegisteredCitizens,
          prevScope.citizens.length,
          lbl,
        ),
      };
    }

    return {
      totalRegisteredProperties,
      totalVerifiedProperties,
      totalPendingProperties,
      totalRejectedProperties,
      totalAssessedTax: currentFinancials.assessedTax,
      grossPaymentCollections: currentFinancials.grossCollections,
      totalRefunds: currentFinancials.totalRefunds,
      netCollections: currentFinancials.netCollections,
      outstandingTaxBalance: currentFinancials.outstandingBalance,
      collectionEfficiency: currentFinancials.collectionEfficiency,
      totalRegisteredCitizens,
      comparisons,
      metadata: {
        timezone: window.timezone,
        financialYearStartMonth: env.FINANCIAL_YEAR_START_MONTH,
        financialYearStartDay: env.FINANCIAL_YEAR_START_DAY,
        effectiveFrom: window.fromDate ?? null,
        effectiveTo: window.toDate ?? null,
        currency: 'INR',
      },
    };
  },

  async getAdvancedCollections(
    filters: AnalyticsFilterInput & { granularity?: 'daily' | 'monthly' | 'yearly' } = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const granularity = filters.granularity ?? 'monthly';
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const refundsByPaymentId = new Map<string, AnalyticsDataset['refunds']>();
    for (const r of scope.refunds) {
      const arr = refundsByPaymentId.get(r.payment_id) ?? [];
      arr.push(r);
      refundsByPaymentId.set(r.payment_id, arr);
    }

    const buckets = new Map<
      string,
      { grossPaise: number; refundPaise: number; count: number }
    >();

    for (const p of scope.payments) {
      if (!isCapturedPaymentStatus(p.status)) continue;
      const ts = p.verified_at ?? p.created_at;
      const periodKey = getPeriodKeyInTimeZone(ts, granularity, window.timezone);
      const entry = buckets.get(periodKey) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      entry.grossPaise += toPaise(p.amount);
      entry.count += 1;

      const hasExplicitRefundRows = (refundsByPaymentId.get(p.id) ?? []).some(
        (r) => r.status === 'processed',
      );
      if (!hasExplicitRefundRows) {
        entry.refundPaise += computePaymentRefundedPaise(p, refundsByPaymentId);
      }
      buckets.set(periodKey, entry);
    }

    // Add explicit processed refunds by their processed_at period
    const scopedPaymentMap = new Map(
      scope.allPaymentsForScopedAssessments.map((p) => [p.id, p]),
    );
    const countedRefundPerPayment = new Map<string, number>();

    for (const r of scope.refunds) {
      if (r.status !== 'processed') continue;
      const parentPayment = scopedPaymentMap.get(r.payment_id);
      if (!parentPayment || !isCapturedPaymentStatus(parentPayment.status)) continue;
      const ts = r.processed_at ?? r.created_at;
      if (
        (window.startUtcIso || window.endUtcIso) &&
        !isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso)
      ) {
        continue;
      }
      const prevSum = countedRefundPerPayment.get(r.payment_id) ?? 0;
      const maxCap = toPaise(parentPayment.amount);
      const allowedPaise = Math.max(0, Math.min(toPaise(r.amount), maxCap - prevSum));
      countedRefundPerPayment.set(r.payment_id, prevSum + allowedPaise);

      const periodKey = getPeriodKeyInTimeZone(ts, granularity, window.timezone);
      const entry = buckets.get(periodKey) ?? { grossPaise: 0, refundPaise: 0, count: 0 };
      entry.refundPaise += allowedPaise;
      buckets.set(periodKey, entry);
    }

    // Build previous period comparison series aligned by index when a period window is active
    let prevSeriesValues: number[] = [];
    let prevTotalNet = 0;
    if (window.previousWindow) {
      const prevWindow: ResolvedDateWindow = {
        fromDate: window.previousWindow.fromDate,
        toDate: window.previousWindow.toDate,
        startUtcIso: window.previousWindow.startUtcIso,
        endUtcIso: window.previousWindow.endUtcIso,
        timezone: window.timezone,
      };
      const prevScope = applyScopeToDataset(
        dataset,
        {
          ...filters,
          from: window.previousWindow.fromDate,
          to: window.previousWindow.toDate,
          financialYear: undefined,
          month: undefined,
          quarter: undefined,
        },
        prevWindow,
      );
      const prevBuckets = new Map<string, number>();
      for (const p of prevScope.payments) {
        if (!isCapturedPaymentStatus(p.status)) continue;
        const key = getPeriodKeyInTimeZone(
          p.verified_at ?? p.created_at,
          granularity,
          window.timezone,
        );
        const refundPaise = computePaymentRefundedPaise(p, refundsByPaymentId, {
          startUtcIso: prevWindow.startUtcIso,
          endUtcIso: prevWindow.endUtcIso,
        });
        const netPaise = toPaise(p.amount) - refundPaise;
        prevBuckets.set(key, (prevBuckets.get(key) ?? 0) + netPaise);
        prevTotalNet += netPaise;
      }
      prevSeriesValues = Array.from(prevBuckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, val]) => paiseToRupees(val));
    }

    const sortedEntries = Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b));
    let totalGrossPaise = 0;
    let totalRefundPaise = 0;
    let totalCount = 0;

    const series = sortedEntries.map(([period, stats], idx) => {
      totalGrossPaise += stats.grossPaise;
      totalRefundPaise += stats.refundPaise;
      totalCount += stats.count;
      const netPaise = stats.grossPaise - stats.refundPaise;
      return {
        period,
        grossCollected: paiseToRupees(stats.grossPaise),
        refunded: paiseToRupees(stats.refundPaise),
        netCollected: paiseToRupees(netPaise),
        transactionCount: stats.count,
        previousPeriodNet: prevSeriesValues[idx] ?? null,
      };
    });

    const totalNet = paiseToRupees(totalGrossPaise - totalRefundPaise);

    return {
      granularity,
      timezone: window.timezone,
      series,
      summary: {
        totalGross: paiseToRupees(totalGrossPaise),
        totalRefunds: paiseToRupees(totalRefundPaise),
        totalNet,
        totalTransactions: totalCount,
        comparison: window.previousWindow
          ? buildComparison(totalNet, paiseToRupees(prevTotalNet), window.previousWindow.label)
          : null,
      },
    };
  },

  async getAdvancedWards(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const wards = filters.wardId
      ? dataset.wards.filter((w) => w.id === filters.wardId)
      : dataset.wards;

    const propertyToWard = new Map(dataset.properties.map((p) => [p.id, p.ward_id]));
    const assessmentToWard = new Map<string, string>();
    for (const a of scope.assessments) {
      const wId = propertyToWard.get(a.property_id);
      if (wId) assessmentToWard.set(a.id, wId);
    }

    const balances = computeAssessmentBalances(
      scope.validAssessments,
      scope.allPaymentsForScopedAssessments,
      scope.refunds,
    );

    const refundsByPaymentId = new Map<string, AnalyticsDataset['refunds']>();
    for (const r of scope.refunds) {
      const arr = refundsByPaymentId.get(r.payment_id) ?? [];
      arr.push(r);
      refundsByPaymentId.set(r.payment_id, arr);
    }

    const wardAcc = new Map<
      string,
      {
        propertyCount: number;
        verifiedProperties: number;
        assessedPaise: number;
        grossPaise: number;
        refundPaise: number;
        outstandingPaise: number;
      }
    >();

    for (const w of wards) {
      wardAcc.set(w.id, {
        propertyCount: 0,
        verifiedProperties: 0,
        assessedPaise: 0,
        grossPaise: 0,
        refundPaise: 0,
        outstandingPaise: 0,
      });
    }

    for (const p of scope.properties) {
      const entry = wardAcc.get(p.ward_id);
      if (!entry) continue;
      entry.propertyCount += 1;
      if (p.verification_status === 'approved') entry.verifiedProperties += 1;
    }

    for (const a of scope.validAssessments) {
      const wId = assessmentToWard.get(a.id);
      if (!wId) continue;
      const entry = wardAcc.get(wId);
      const bal = balances.get(a.id);
      if (!entry || !bal) continue;
      entry.assessedPaise += bal.totalPayablePaise;
      entry.outstandingPaise += bal.outstandingPaise;
    }

    for (const pay of scope.payments) {
      if (!isCapturedPaymentStatus(pay.status)) continue;
      const wId = assessmentToWard.get(pay.assessment_id);
      if (!wId) continue;
      const entry = wardAcc.get(wId);
      if (!entry) continue;
      entry.grossPaise += toPaise(pay.amount);
      const hasExplicitRefundRows = (refundsByPaymentId.get(pay.id) ?? []).some(
        (r) => r.status === 'processed',
      );
      if (!hasExplicitRefundRows) {
        entry.refundPaise += computePaymentRefundedPaise(pay, refundsByPaymentId);
      }
    }

    const paymentMap = new Map(scope.allPaymentsForScopedAssessments.map((p) => [p.id, p]));
    const refundCapPerPay = new Map<string, number>();
    for (const r of scope.refunds) {
      if (r.status !== 'processed') continue;
      const pay = paymentMap.get(r.payment_id);
      if (!pay || !isCapturedPaymentStatus(pay.status)) continue;
      if (
        (window.startUtcIso || window.endUtcIso) &&
        !isTimestampInUtcWindow(r.processed_at ?? r.created_at, window.startUtcIso, window.endUtcIso)
      ) {
        continue;
      }
      const wId = assessmentToWard.get(pay.assessment_id);
      if (!wId) continue;
      const entry = wardAcc.get(wId);
      if (!entry) continue;
      const prev = refundCapPerPay.get(pay.id) ?? 0;
      const allowed = Math.max(0, Math.min(toPaise(r.amount), toPaise(pay.amount) - prev));
      refundCapPerPay.set(pay.id, prev + allowed);
      entry.refundPaise += allowed;
    }

    return wards.map((w) => {
      const entry = wardAcc.get(w.id)!;
      const netPaise = entry.grossPaise - entry.refundPaise;
      return {
        wardId: w.id,
        wardCode: w.code,
        wardName: w.name,
        zone: w.zone,
        propertyCount: entry.propertyCount,
        verifiedProperties: entry.verifiedProperties,
        assessedAmount: paiseToRupees(entry.assessedPaise),
        grossCollected: paiseToRupees(entry.grossPaise),
        refundedAmount: paiseToRupees(entry.refundPaise),
        netCollected: paiseToRupees(netPaise),
        outstandingAmount: paiseToRupees(entry.outstandingPaise),
        collectionEfficiency: computeCollectionEfficiency(netPaise, entry.assessedPaise),
      };
    });
  },

  async getAdvancedProperties(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const byType = new Map<string, number>();
    const byStatus = new Map<string, number>();
    const byUsage = new Map<string, number>();

    for (const p of scope.properties) {
      byType.set(p.property_type, (byType.get(p.property_type) ?? 0) + 1);
      byStatus.set(p.verification_status, (byStatus.get(p.verification_status) ?? 0) + 1);
      byUsage.set(p.usage_category, (byUsage.get(p.usage_category) ?? 0) + 1);
    }

    return {
      total: scope.properties.length,
      byPropertyType: Array.from(byType.entries()).map(([propertyType, count]) => ({
        propertyType,
        count,
      })),
      byVerificationStatus: Array.from(byStatus.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      byUsageCategory: Array.from(byUsage.entries()).map(([usageCategory, count]) => ({
        usageCategory,
        count,
      })),
    };
  },

  async getAdvancedPayments(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const statusStats = new Map<string, { count: number; amountPaise: number }>();
    const methodStats = new Map<string, { count: number; amountPaise: number }>();

    for (const p of scope.payments) {
      const normalizedStatus = p.status === 'verified' ? 'captured' : p.status;
      const st = statusStats.get(normalizedStatus) ?? { count: 0, amountPaise: 0 };
      st.count += 1;
      st.amountPaise += toPaise(p.amount);
      statusStats.set(normalizedStatus, st);

      if (isCapturedPaymentStatus(p.status)) {
        const methodKey = p.payment_method ?? (p.is_simulated ? 'simulated' : p.provider);
        const mt = methodStats.get(methodKey) ?? { count: 0, amountPaise: 0 };
        mt.count += 1;
        mt.amountPaise += toPaise(p.amount);
        methodStats.set(methodKey, mt);
      }
    }

    const orderedStatuses = [
      'captured',
      'pending',
      'created',
      'authorized',
      'failed',
      'refunded',
      'partially_refunded',
    ];
    const byStatus = orderedStatuses
      .filter((s) => statusStats.has(s))
      .map((s) => {
        const st = statusStats.get(s)!;
        return {
          status: s,
          count: st.count,
          amount: paiseToRupees(st.amountPaise),
        };
      });

    return {
      totalPayments: scope.payments.length,
      capturedCount: statusStats.get('captured')?.count ?? 0,
      capturedAmount: paiseToRupees(statusStats.get('captured')?.amountPaise ?? 0),
      pendingCount:
        (statusStats.get('pending')?.count ?? 0) +
        (statusStats.get('created')?.count ?? 0) +
        (statusStats.get('authorized')?.count ?? 0),
      pendingAmount: paiseToRupees(
        (statusStats.get('pending')?.amountPaise ?? 0) +
          (statusStats.get('created')?.amountPaise ?? 0) +
          (statusStats.get('authorized')?.amountPaise ?? 0),
      ),
      failedCount: statusStats.get('failed')?.count ?? 0,
      failedAmount: paiseToRupees(statusStats.get('failed')?.amountPaise ?? 0),
      refundedCount: statusStats.get('refunded')?.count ?? 0,
      refundedAmount: paiseToRupees(statusStats.get('refunded')?.amountPaise ?? 0),
      partiallyRefundedCount: statusStats.get('partially_refunded')?.count ?? 0,
      partiallyRefundedAmount: paiseToRupees(
        statusStats.get('partially_refunded')?.amountPaise ?? 0,
      ),
      byStatus,
      byMethod: Array.from(methodStats.entries()).map(([method, stats]) => ({
        method,
        count: stats.count,
        amount: paiseToRupees(stats.amountPaise),
      })),
    };
  },

  async getAdvancedAssessments(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const balances = computeAssessmentBalances(
      scope.validAssessments,
      scope.allPaymentsForScopedAssessments,
      scope.refunds,
    );

    const byStatusMap = new Map<string, { count: number; amountPaise: number }>();
    const trendMap = new Map<string, { count: number; totalPayablePaise: number }>();

    let validPayablePaise = 0;
    let validPaidPaise = 0;
    let validOutstandingPaise = 0;

    for (const a of scope.assessments) {
      const st = byStatusMap.get(a.status) ?? { count: 0, amountPaise: 0 };
      st.count += 1;
      st.amountPaise += toPaise(a.total_payable);
      byStatusMap.set(a.status, st);

      if (a.status !== 'cancelled') {
        const bal = balances.get(a.id)!;
        validPayablePaise += bal.totalPayablePaise;
        validPaidPaise += bal.netPaidPaise;
        validOutstandingPaise += bal.outstandingPaise;

        const month = formatIsoInTimeZone(a.created_at, window.timezone).slice(0, 7);
        const t = trendMap.get(month) ?? { count: 0, totalPayablePaise: 0 };
        t.count += 1;
        t.totalPayablePaise += bal.totalPayablePaise;
        trendMap.set(month, t);
      }
    }

    const validCount = scope.validAssessments.length;
    const avgPaise = validCount > 0 ? Math.round(validPayablePaise / validCount) : 0;

    return {
      totalAssessments: validCount,
      cancelledAssessments: scope.assessments.length - validCount,
      averageAssessmentAmount: paiseToRupees(avgPaise),
      totalPayable: paiseToRupees(validPayablePaise),
      totalPaid: paiseToRupees(validPaidPaise),
      totalOutstanding: paiseToRupees(validOutstandingPaise),
      byStatus: Array.from(byStatusMap.entries()).map(([status, stats]) => ({
        status,
        count: stats.count,
        amount: paiseToRupees(stats.amountPaise),
      })),
      trend: Array.from(trendMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([period, stats]) => ({
          period,
          count: stats.count,
          assessedAmount: paiseToRupees(stats.totalPayablePaise),
        })),
    };
  },

  async getAdvancedOutstanding(
    filters: AnalyticsFilterInput = {},
    preloadedDataset?: AnalyticsDataset,
  ) {
    const window = resolveDateWindow(filters);
    const adminClient = getSupabaseAdminClient();
    const dataset =
      preloadedDataset ??
      (await getCachedAnalyticsDataset(adminClient, {
        wardId: filters.wardId,
        propertyType: filters.propertyType,
      }));
    const scope = applyScopeToDataset(dataset, filters, window);

    const balances = computeAssessmentBalances(
      scope.validAssessments,
      scope.allPaymentsForScopedAssessments,
      scope.refunds,
    );

    const propMap = new Map(dataset.properties.map((p) => [p.id, p]));
    const wardMap = new Map(dataset.wards.map((w) => [w.id, w]));
    const citizenMap = new Map(dataset.citizens.map((c) => [c.id, c]));

    const todayLocal = formatIsoInTimeZone(new Date().toISOString(), window.timezone);
    const todayMs = Date.parse(`${todayLocal}T00:00:00Z`);

    const b1 = env.AGEING_BUCKET_1_MAX_DAYS;
    const b2 = env.AGEING_BUCKET_2_MAX_DAYS;
    const b3 = env.AGEING_BUCKET_3_MAX_DAYS;

    const ageingBuckets = [
      { key: 'not_due', label: 'Not Yet Due', count: 0, amountPaise: 0 },
      { key: 'bucket_1', label: `1-${b1} Days`, count: 0, amountPaise: 0 },
      { key: 'bucket_2', label: `${b1 + 1}-${b2} Days`, count: 0, amountPaise: 0 },
      { key: 'bucket_3', label: `${b2 + 1}-${b3} Days`, count: 0, amountPaise: 0 },
      { key: 'bucket_4', label: `${b3}+ Days`, count: 0, amountPaise: 0 },
    ];

    const wardOutstanding = new Map<
      string,
      { wardId: string; wardCode: string; wardName: string; outstandingPaise: number; properties: Set<string> }
    >();

    for (const w of dataset.wards) {
      if (filters.wardId && w.id !== filters.wardId) continue;
      wardOutstanding.set(w.id, {
        wardId: w.id,
        wardCode: w.code,
        wardName: w.name,
        outstandingPaise: 0,
        properties: new Set(),
      });
    }

    const propertiesWithDues = new Set<string>();
    const defaulters: Array<{
      assessmentId: string;
      assessmentNumber: string;
      propertyNumber: string;
      citizenName: string;
      wardName: string;
      financialYear: string;
      dueDate: string;
      overdueDays: number;
      outstandingAmount: number;
    }> = [];

    let totalOutstandingPaise = 0;
    let assessmentsWithDuesCount = 0;

    for (const a of scope.validAssessments) {
      const bal = balances.get(a.id);
      if (!bal || bal.outstandingPaise <= 0) continue;

      assessmentsWithDuesCount += 1;
      totalOutstandingPaise += bal.outstandingPaise;
      propertiesWithDues.add(a.property_id);

      const prop = propMap.get(a.property_id);
      const ward = prop ? wardMap.get(prop.ward_id) : undefined;
      const citizen = citizenMap.get(a.owner_id);

      if (prop && wardOutstanding.has(prop.ward_id)) {
        const wEntry = wardOutstanding.get(prop.ward_id)!;
        wEntry.outstandingPaise += bal.outstandingPaise;
        wEntry.properties.add(prop.id);
      }

      const dueMs = Date.parse(`${a.due_date}T00:00:00Z`);
      const overdueDays = Math.floor((todayMs - dueMs) / 86_400_000);

      let bucketIdx = 0;
      if (overdueDays > b3) bucketIdx = 4;
      else if (overdueDays > b2) bucketIdx = 3;
      else if (overdueDays > b1) bucketIdx = 2;
      else if (overdueDays > 0) bucketIdx = 1;

      ageingBuckets[bucketIdx]!.count += 1;
      ageingBuckets[bucketIdx]!.amountPaise += bal.outstandingPaise;

      defaulters.push({
        assessmentId: a.id,
        assessmentNumber: a.assessment_number,
        propertyNumber: prop?.property_number ?? 'N/A',
        citizenName: citizen?.full_name ?? 'Citizen',
        wardName: ward ? `${ward.code} — ${ward.name}` : 'Unknown Ward',
        financialYear: a.financial_year,
        dueDate: a.due_date,
        overdueDays: Math.max(0, overdueDays),
        outstandingAmount: paiseToRupees(bal.outstandingPaise),
      });
    }

    defaulters.sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    return {
      totalOutstanding: paiseToRupees(totalOutstandingPaise),
      propertiesWithDuesCount: propertiesWithDues.size,
      assessmentsWithDuesCount,
      ageingRules: {
        bucket1MaxDays: b1,
        bucket2MaxDays: b2,
        bucket3MaxDays: b3,
      },
      ageingBuckets: ageingBuckets.map((b) => ({
        key: b.key,
        label: b.label,
        count: b.count,
        amount: paiseToRupees(b.amountPaise),
      })),
      byWard: Array.from(wardOutstanding.values()).map((w) => ({
        wardId: w.wardId,
        wardCode: w.wardCode,
        wardName: w.wardName,
        outstandingAmount: paiseToRupees(w.outstandingPaise),
        propertiesWithDues: w.properties.size,
      })),
      topDefaulters: defaulters.slice(0, 10),
    };
  },
};
