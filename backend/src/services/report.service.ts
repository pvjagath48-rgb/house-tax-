import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { analyticsRepository } from '../repositories/analytics.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { reportRepository } from '../repositories/report.repository.js';
import type {
  AuthenticatedUser,
  ReportJobRecord,
  ReportJobStatus,
  ReportOutputFormat,
} from '../types/domain.js';
import {
  formatIsoInTimeZone,
  isTimestampInUtcWindow,
  resolveDateWindow,
  type AnalyticsFilterInput,
} from '../utils/dateRange.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { paiseToRupees, toPaise } from '../utils/money.js';
import { analyticsService } from './analytics.service.js';
import {
  computeAssessmentBalances,
  computeCollectionEfficiency,
  computePaymentRefundedPaise,
  isCapturedPaymentStatus,
} from './financialCalculations.js';
import {
  renderCsvReport,
  renderPdfReport,
  renderXlsxReport,
  type RenderReportPayload,
  type ReportColumnDef,
  type ReportSummaryMetric,
} from './reportRenderer.js';

export type CanonicalReportType =
  | 'property_register'
  | 'citizen_register'
  | 'property_verification'
  | 'tax_assessment'
  | 'payment_collection'
  | 'refund_report'
  | 'outstanding_dues'
  | 'defaulters'
  | 'ward_wise_collection'
  | 'monthly_collection'
  | 'yearly_financial'
  | 'property_distribution'
  | 'payment_reconciliation';

export type AnyReportType =
  | CanonicalReportType
  | 'property_registration'
  | 'citizen'
  | 'ward_wise'
  | 'financial_year';

export interface ReportCatalogItem {
  id: CanonicalReportType;
  name: string;
  description: string;
  availableFilters: string[];
  supportedFormats: ReportOutputFormat[];
}

export const REPORT_CATALOG: readonly ReportCatalogItem[] = [
  {
    id: 'property_register',
    name: 'Property Register Report',
    description: 'Complete inventory of active registered properties, area metrics, and ward assignments.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'citizen_register',
    name: 'Citizen Register Report',
    description: 'Directory of registered municipal taxpayer accounts, status, and linked property counts.',
    availableFilters: ['from', 'to', 'wardId', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'property_verification',
    name: 'Property Verification Report',
    description: 'Audit of property verification queue status, approvals, rejections, and review dates.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType', 'verificationStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'tax_assessment',
    name: 'Tax Assessment Report',
    description: 'Detailed assessment ledger with base tax, rebates, penalties, net paid, and balances.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'payment_collection',
    name: 'Payment Collection Report',
    description: 'Verified and captured payment transactions reconciled with assessment and property details.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'paymentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'refund_report',
    name: 'Refund Report',
    description: 'Processed, pending, and failed payment refunds with parent transaction references.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'outstanding_dues',
    name: 'Outstanding Dues Report',
    description: 'Active unpaid and partially paid assessments with net outstanding balance and due dates.',
    availableFilters: ['from', 'to', 'financialYear', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'defaulters',
    name: 'Defaulters Report',
    description: 'Past-due assessments exceeding payment due dates with overdue day ageing and contact info.',
    availableFilters: ['financialYear', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'ward_wise_collection',
    name: 'Ward-wise Collection Report',
    description: 'Ward-level financial summary comparing assessed demand, gross/net collections, and efficiency.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'month', 'wardId', 'propertyType', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'monthly_collection',
    name: 'Monthly Collection Report',
    description: 'Month-by-month revenue aggregation showing gross receipts, refunds, and net collections.',
    availableFilters: ['from', 'to', 'financialYear', 'quarter', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'yearly_financial',
    name: 'Yearly Financial Report',
    description: 'Financial-year consolidated statement covering assessments, collections, refunds, and recovery %.',
    availableFilters: ['financialYear', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'property_distribution',
    name: 'Property Distribution Report',
    description: 'Portfolio breakdown by property category, usage class, verification state, and built-up area.',
    availableFilters: ['from', 'to', 'wardId', 'propertyType'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
  {
    id: 'payment_reconciliation',
    name: 'Payment Reconciliation Report',
    description: 'Cross-table audit comparing assessment paid totals against captured payments minus processed refunds.',
    availableFilters: ['financialYear', 'wardId', 'propertyType', 'assessmentStatus', 'search'],
    supportedFormats: ['csv', 'xlsx', 'pdf', 'json'],
  },
];

export function normalizeReportType(raw: AnyReportType): CanonicalReportType {
  switch (raw) {
    case 'property_registration':
      return 'property_register';
    case 'citizen':
      return 'citizen_register';
    case 'ward_wise':
      return 'ward_wise_collection';
    case 'financial_year':
      return 'yearly_financial';
    default:
      return raw;
  }
}

export interface ReportFilterOptions extends AnalyticsFilterInput {
  verificationStatus?: string;
  search?: string;
}

function formatInrMetric(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function sanitizeFilenameSegment(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}

function buildAppliedFilterLabels(filters: ReportFilterOptions, resolvedWindow: ReturnType<typeof resolveDateWindow>): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.financialYear) out['Financial Year'] = filters.financialYear;
  if (filters.quarter) out['Quarter'] = filters.quarter;
  if (filters.month) out['Month'] = filters.month;
  if (resolvedWindow.fromDate) out['From'] = resolvedWindow.fromDate;
  if (resolvedWindow.toDate) out['To'] = resolvedWindow.toDate;
  if (filters.wardId) out['Ward ID'] = filters.wardId;
  if (filters.propertyType) out['Property Type'] = filters.propertyType;
  if (filters.assessmentStatus) out['Assessment Status'] = filters.assessmentStatus;
  if (filters.paymentStatus) out['Payment Status'] = filters.paymentStatus;
  if (filters.verificationStatus) out['Verification Status'] = filters.verificationStatus;
  if (filters.search) out['Search'] = filters.search;
  return out;
}

export const reportService = {
  getCatalog() {
    return REPORT_CATALOG;
  },

  async buildReportPayload(
    rawType: AnyReportType,
    filters: ReportFilterOptions = {},
  ): Promise<RenderReportPayload> {
    const reportType = normalizeReportType(rawType);
    const catalogItem = REPORT_CATALOG.find((c) => c.id === reportType)!;
    const window = resolveDateWindow(filters);
    const hasExplicitDate = Boolean(filters.from || filters.to || filters.month || filters.quarter);
    const term = filters.search?.trim().toLowerCase();

    const adminClient = getSupabaseAdminClient();
    const dataset = await analyticsRepository.loadAnalyticsDataset(adminClient, {
      wardId: filters.wardId,
      propertyType: filters.propertyType,
    });

    const wardMap = new Map(dataset.wards.map((w) => [w.id, w]));
    const propMap = new Map(dataset.properties.map((p) => [p.id, p]));
    const citizenMap = new Map(dataset.citizens.map((c) => [c.id, c]));

    const scopedProps = dataset.properties.filter((p) => {
      if (filters.wardId && p.ward_id !== filters.wardId) return false;
      if (filters.propertyType && p.property_type !== filters.propertyType) return false;
      if (filters.verificationStatus && p.verification_status !== filters.verificationStatus) {
        return false;
      }
      if (hasExplicitDate && (window.startUtcIso || window.endUtcIso)) {
        if (!isTimestampInUtcWindow(p.created_at, window.startUtcIso, window.endUtcIso)) {
          return false;
        }
      }
      return true;
    });
    const scopedPropIds = new Set(dataset.properties.map((p) => p.id));

    const scopedAssessments = dataset.assessments.filter((a) => {
      if (!scopedPropIds.has(a.property_id)) return false;
      if (filters.financialYear && a.financial_year !== filters.financialYear) return false;
      if (filters.assessmentStatus && a.status !== filters.assessmentStatus) return false;
      if (hasExplicitDate && (window.startUtcIso || window.endUtcIso)) {
        if (!isTimestampInUtcWindow(a.created_at, window.startUtcIso, window.endUtcIso)) {
          return false;
        }
      }
      return true;
    });

    const validAssessments = scopedAssessments.filter((a) => a.status !== 'cancelled');
    const assessMap = new Map(dataset.assessments.map((a) => [a.id, a]));
    const scopedAssessIds = new Set(scopedAssessments.map((a) => a.id));

    const balances = computeAssessmentBalances(validAssessments, dataset.payments, dataset.refunds);
    const refundsByPayment = new Map<string, typeof dataset.refunds>();
    for (const r of dataset.refunds) {
      const list = refundsByPayment.get(r.payment_id) ?? [];
      list.push(r);
      refundsByPayment.set(r.payment_id, list);
    }

    let columns: ReportColumnDef[] = [];
    let rows: Array<Record<string, unknown>> = [];
    let summaryMetrics: ReportSummaryMetric[] = [];

    if (reportType === 'property_register' || reportType === 'property_verification') {
      columns =
        reportType === 'property_register'
          ? [
              { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.3 },
              { key: 'Ward', label: 'Ward', widthWeight: 1.4 },
              { key: 'Type', label: 'Type', widthWeight: 1 },
              { key: 'Usage', label: 'Usage', widthWeight: 1 },
              { key: 'BuiltUpSqFt', label: 'Built-Up SqFt', type: 'number', widthWeight: 0.9 },
              { key: 'LandSqFt', label: 'Land SqFt', type: 'number', widthWeight: 0.9 },
              { key: 'VerificationStatus', label: 'Status', widthWeight: 0.9 },
              { key: 'RegisteredDate', label: 'Registered', type: 'date', widthWeight: 1 },
            ]
          : [
              { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.3 },
              { key: 'Ward', label: 'Ward', widthWeight: 1.3 },
              { key: 'Type', label: 'Type', widthWeight: 0.9 },
              { key: 'VerificationStatus', label: 'Status', widthWeight: 0.9 },
              { key: 'Address', label: 'Address', widthWeight: 1.8 },
              { key: 'RegisteredDate', label: 'Submitted', type: 'date', widthWeight: 1 },
            ];

      rows = scopedProps
        .filter((p) => {
          if (!term) return true;
          return (
            p.property_number.toLowerCase().includes(term) ||
            p.address_line.toLowerCase().includes(term) ||
            p.city.toLowerCase().includes(term)
          );
        })
        .map((p) => {
          const ward = wardMap.get(p.ward_id);
          return {
            PropertyNumber: p.property_number,
            Ward: ward ? `${ward.code} — ${ward.name}` : 'Unknown',
            Type: p.property_type,
            Usage: p.usage_category,
            BuiltUpSqFt: Number(p.built_up_area_sqft),
            LandSqFt: Number(p.land_area_sqft),
            VerificationStatus: p.verification_status,
            Address: `${p.address_line}, ${p.city}`,
            RegisteredDate: formatIsoInTimeZone(p.created_at, window.timezone),
          };
        });

      const approved = rows.filter((r) => r.VerificationStatus === 'approved').length;
      const pending = rows.filter((r) => r.VerificationStatus === 'pending').length;
      const rejected = rows.filter((r) => r.VerificationStatus === 'rejected').length;
      summaryMetrics = [
        { label: 'Total Properties', value: String(rows.length) },
        { label: 'Approved', value: String(approved) },
        { label: 'Pending', value: String(pending) },
        { label: 'Rejected', value: String(rejected) },
      ];
    } else if (reportType === 'citizen_register') {
      columns = [
        { key: 'Name', label: 'Citizen Name', widthWeight: 1.4 },
        { key: 'Email', label: 'Email', widthWeight: 1.6 },
        { key: 'Phone', label: 'Phone', widthWeight: 1.1 },
        { key: 'PropertiesCount', label: 'Properties', type: 'number', widthWeight: 0.8 },
        { key: 'Active', label: 'Status', widthWeight: 0.8 },
        { key: 'Registered', label: 'Registered', type: 'date', widthWeight: 1 },
      ];
      const propCountByOwner = new Map<string, number>();
      for (const p of dataset.properties) {
        propCountByOwner.set(p.owner_id, (propCountByOwner.get(p.owner_id) ?? 0) + 1);
      }
      rows = dataset.citizens
        .filter((c) => {
          if (filters.wardId && c.ward_id && c.ward_id !== filters.wardId) return false;
          if (hasExplicitDate && (window.startUtcIso || window.endUtcIso)) {
            if (!isTimestampInUtcWindow(c.created_at, window.startUtcIso, window.endUtcIso)) {
              return false;
            }
          }
          if (term) {
            return (
              c.full_name.toLowerCase().includes(term) ||
              c.email.toLowerCase().includes(term)
            );
          }
          return true;
        })
        .map((c) => ({
          Name: c.full_name,
          Email: c.email,
          Phone: c.phone ?? '—',
          PropertiesCount: propCountByOwner.get(c.id) ?? 0,
          Active: c.is_active ? 'Active' : 'Inactive',
          Registered: formatIsoInTimeZone(c.created_at, window.timezone),
        }));

      const activeCount = rows.filter((r) => r.Active === 'Active').length;
      summaryMetrics = [
        { label: 'Registered Citizens', value: String(rows.length) },
        { label: 'Active Accounts', value: String(activeCount) },
        { label: 'Inactive Accounts', value: String(rows.length - activeCount) },
      ];
    } else if (reportType === 'payment_collection') {
      columns = [
        { key: 'Reference', label: 'Payment Ref', widthWeight: 1.4 },
        { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.2 },
        { key: 'Citizen', label: 'Citizen', widthWeight: 1.2 },
        { key: 'FinancialYear', label: 'FY', widthWeight: 0.8 },
        { key: 'AmountINR', label: 'Amount (INR)', type: 'currency', widthWeight: 1 },
        { key: 'RefundedINR', label: 'Refunded (INR)', type: 'currency', widthWeight: 1 },
        { key: 'Status', label: 'Status', widthWeight: 0.9 },
        { key: 'Mode', label: 'Mode', widthWeight: 0.9 },
        { key: 'VerifiedDate', label: 'Date', type: 'date', widthWeight: 0.9 },
      ];

      const filteredPayments = dataset.payments.filter((p) => {
        if (!scopedAssessIds.has(p.assessment_id)) return false;
        if (filters.paymentStatus) {
          if (p.status !== filters.paymentStatus) return false;
        } else if (!isCapturedPaymentStatus(p.status)) {
          return false;
        }
        if (window.startUtcIso || window.endUtcIso) {
          const ts = isCapturedPaymentStatus(p.status)
            ? (p.verified_at ?? p.created_at)
            : p.created_at;
          if (!isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso)) return false;
        }
        return true;
      });

      let grossPaise = 0;
      let refundedPaise = 0;
      rows = filteredPayments
        .map((p) => {
          const assess = assessMap.get(p.assessment_id);
          const prop = assess ? propMap.get(assess.property_id) : undefined;
          const citizen = citizenMap.get(p.citizen_id);
          const refPaise = computePaymentRefundedPaise(p, refundsByPayment);
          if (isCapturedPaymentStatus(p.status)) {
            grossPaise += toPaise(p.amount);
            refundedPaise += refPaise;
          }
          return {
            Reference: p.gateway_payment_id ?? p.gateway_order_id,
            PropertyNumber: prop?.property_number ?? '—',
            Citizen: citizen?.full_name ?? 'Citizen',
            FinancialYear: assess?.financial_year ?? '—',
            AmountINR: Number(p.amount),
            RefundedINR: paiseToRupees(refPaise),
            Status: p.status === 'verified' ? 'captured' : p.status,
            Mode: p.is_simulated ? 'simulated' : (p.payment_method ?? p.provider),
            VerifiedDate: formatIsoInTimeZone(p.verified_at ?? p.created_at, window.timezone),
          };
        })
        .filter((row) => {
          if (!term) return true;
          return (
            String(row.Reference).toLowerCase().includes(term) ||
            String(row.PropertyNumber).toLowerCase().includes(term) ||
            String(row.Citizen).toLowerCase().includes(term)
          );
        });

      summaryMetrics = [
        { label: 'Transactions', value: String(rows.length) },
        { label: 'Gross Collected', value: formatInrMetric(paiseToRupees(grossPaise)) },
        { label: 'Refunds', value: formatInrMetric(paiseToRupees(refundedPaise)) },
        {
          label: 'Net Collected',
          value: formatInrMetric(paiseToRupees(grossPaise - refundedPaise)),
        },
      ];
    } else if (reportType === 'refund_report') {
      columns = [
        { key: 'RefundReference', label: 'Refund Ref', widthWeight: 1.3 },
        { key: 'PaymentReference', label: 'Payment Ref', widthWeight: 1.3 },
        { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.2 },
        { key: 'FinancialYear', label: 'FY', widthWeight: 0.8 },
        { key: 'RefundAmountINR', label: 'Refund (INR)', type: 'currency', widthWeight: 1 },
        { key: 'Status', label: 'Status', widthWeight: 0.9 },
        { key: 'Reason', label: 'Reason', widthWeight: 1.4 },
        { key: 'ProcessedDate', label: 'Date', type: 'date', widthWeight: 0.9 },
      ];

      const paymentMap = new Map(dataset.payments.map((p) => [p.id, p]));
      const refundRows: Array<Record<string, unknown>> = [];
      let processedPaise = 0;

      for (const r of dataset.refunds) {
        if (!scopedAssessIds.has(r.assessment_id)) continue;
        const ts = r.processed_at ?? r.created_at;
        if (
          (window.startUtcIso || window.endUtcIso) &&
          !isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso)
        ) {
          continue;
        }
        const pay = paymentMap.get(r.payment_id);
        const assess = assessMap.get(r.assessment_id);
        const prop = assess ? propMap.get(assess.property_id) : undefined;
        if (r.status === 'processed') processedPaise += toPaise(r.amount);
        refundRows.push({
          RefundReference: r.refund_reference ?? r.id.slice(0, 12),
          PaymentReference: pay?.gateway_payment_id ?? pay?.gateway_order_id ?? r.payment_id,
          PropertyNumber: prop?.property_number ?? '—',
          FinancialYear: assess?.financial_year ?? '—',
          RefundAmountINR: Number(r.amount),
          Status: r.status,
          Reason: r.reason ?? '—',
          ProcessedDate: formatIsoInTimeZone(ts, window.timezone),
        });
      }

      // Include legacy refunded payments without explicit payment_refunds rows
      const paymentsWithRows = new Set(dataset.refunds.map((r) => r.payment_id));
      for (const p of dataset.payments) {
        if (!scopedAssessIds.has(p.assessment_id)) continue;
        if (paymentsWithRows.has(p.id)) continue;
        if (p.status !== 'refunded' && Number(p.refunded_amount ?? 0) <= 0) continue;
        const ts = p.updated_at ?? p.verified_at ?? p.created_at;
        if (
          (window.startUtcIso || window.endUtcIso) &&
          !isTimestampInUtcWindow(ts, window.startUtcIso, window.endUtcIso)
        ) {
          continue;
        }
        const assess = assessMap.get(p.assessment_id);
        const prop = assess ? propMap.get(assess.property_id) : undefined;
        const amtPaise =
          Number(p.refunded_amount ?? 0) > 0 ? toPaise(p.refunded_amount!) : toPaise(p.amount);
        processedPaise += amtPaise;
        refundRows.push({
          RefundReference: `PAY-REF-${p.id.slice(0, 8).toUpperCase()}`,
          PaymentReference: p.gateway_payment_id ?? p.gateway_order_id,
          PropertyNumber: prop?.property_number ?? '—',
          FinancialYear: assess?.financial_year ?? '—',
          RefundAmountINR: paiseToRupees(amtPaise),
          Status: 'processed',
          Reason: 'Recorded on payment ledger',
          ProcessedDate: formatIsoInTimeZone(ts, window.timezone),
        });
      }

      rows = refundRows.filter((row) => {
        if (!term) return true;
        return (
          String(row.RefundReference).toLowerCase().includes(term) ||
          String(row.PaymentReference).toLowerCase().includes(term) ||
          String(row.PropertyNumber).toLowerCase().includes(term)
        );
      });

      summaryMetrics = [
        { label: 'Refund Records', value: String(rows.length) },
        { label: 'Processed Refunds', value: formatInrMetric(paiseToRupees(processedPaise)) },
      ];
    } else if (reportType === 'ward_wise_collection') {
      const wards = await analyticsService.getAdvancedWards(filters);
      columns = [
        { key: 'WardCode', label: 'Code', widthWeight: 0.8 },
        { key: 'WardName', label: 'Ward Name', widthWeight: 1.4 },
        { key: 'Zone', label: 'Zone', widthWeight: 0.9 },
        { key: 'Properties', label: 'Properties', type: 'number', widthWeight: 0.8 },
        { key: 'AssessedINR', label: 'Assessed (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'GrossCollectedINR', label: 'Gross (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'RefundedINR', label: 'Refunds (INR)', type: 'currency', widthWeight: 1 },
        { key: 'NetCollectedINR', label: 'Net (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'OutstandingINR', label: 'Outstanding (INR)', type: 'currency', widthWeight: 1.1 },
      ];
      rows = wards
        .filter(
          (w) =>
            !term ||
            w.wardName.toLowerCase().includes(term) ||
            w.wardCode.toLowerCase().includes(term),
        )
        .map((w) => ({
          WardCode: w.wardCode,
          WardName: w.wardName,
          Zone: w.zone,
          Properties: w.propertyCount,
          AssessedINR: w.assessedAmount,
          GrossCollectedINR: w.grossCollected,
          RefundedINR: w.refundedAmount,
          NetCollectedINR: w.netCollected,
          OutstandingINR: w.outstandingAmount,
          EfficiencyPercent: w.collectionEfficiency,
        }));

      const totalAssessed = rows.reduce((s, r) => s + Number(r.AssessedINR ?? 0), 0);
      const totalNet = rows.reduce((s, r) => s + Number(r.NetCollectedINR ?? 0), 0);
      const totalOut = rows.reduce((s, r) => s + Number(r.OutstandingINR ?? 0), 0);
      summaryMetrics = [
        { label: 'Wards', value: String(rows.length) },
        { label: 'Total Assessed', value: formatInrMetric(totalAssessed) },
        { label: 'Net Collected', value: formatInrMetric(totalNet) },
        { label: 'Outstanding', value: formatInrMetric(totalOut) },
      ];
    } else if (reportType === 'monthly_collection') {
      const colData = await analyticsService.getAdvancedCollections({
        ...filters,
        granularity: 'monthly',
      });
      columns = [
        { key: 'Month', label: 'Month', widthWeight: 1 },
        { key: 'Transactions', label: 'Transactions', type: 'number', widthWeight: 0.9 },
        { key: 'GrossCollectedINR', label: 'Gross (INR)', type: 'currency', widthWeight: 1.2 },
        { key: 'RefundedINR', label: 'Refunds (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'NetCollectedINR', label: 'Net Collected (INR)', type: 'currency', widthWeight: 1.2 },
      ];
      rows = colData.series.map((s) => ({
        Month: s.period,
        Transactions: s.transactionCount,
        GrossCollectedINR: s.grossCollected,
        RefundedINR: s.refunded,
        NetCollectedINR: s.netCollected,
      }));
      summaryMetrics = [
        { label: 'Months', value: String(rows.length) },
        { label: 'Transactions', value: String(colData.summary.totalTransactions) },
        { label: 'Gross Collected', value: formatInrMetric(colData.summary.totalGross) },
        { label: 'Net Collected', value: formatInrMetric(colData.summary.totalNet) },
      ];
    } else if (reportType === 'yearly_financial') {
      columns = [
        { key: 'FinancialYear', label: 'Financial Year', widthWeight: 1 },
        { key: 'Assessments', label: 'Assessments', type: 'number', widthWeight: 0.9 },
        { key: 'TotalAssessedINR', label: 'Assessed (INR)', type: 'currency', widthWeight: 1.2 },
        { key: 'GrossCollectedINR', label: 'Gross (INR)', type: 'currency', widthWeight: 1.2 },
        { key: 'RefundsINR', label: 'Refunds (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'NetCollectedINR', label: 'Net (INR)', type: 'currency', widthWeight: 1.2 },
        { key: 'OutstandingINR', label: 'Outstanding (INR)', type: 'currency', widthWeight: 1.2 },
        { key: 'EfficiencyPercent', label: 'Efficiency %', type: 'number', widthWeight: 0.9 },
      ];

      const grouped = new Map<
        string,
        {
          count: number;
          assessedPaise: number;
          grossPaise: number;
          refundPaise: number;
          outstandingPaise: number;
        }
      >();
      for (const a of validAssessments) {
        const bal = balances.get(a.id)!;
        const entry = grouped.get(a.financial_year) ?? {
          count: 0,
          assessedPaise: 0,
          grossPaise: 0,
          refundPaise: 0,
          outstandingPaise: 0,
        };
        entry.count += 1;
        entry.assessedPaise += bal.totalPayablePaise;
        entry.grossPaise += bal.grossCapturedPaise;
        entry.refundPaise += bal.processedRefundPaise;
        entry.outstandingPaise += bal.outstandingPaise;
        grouped.set(a.financial_year, entry);
      }

      rows = Array.from(grouped.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([fy, val]) => {
          const netPaise = val.grossPaise - val.refundPaise;
          return {
            FinancialYear: fy,
            Assessments: val.count,
            TotalAssessedINR: paiseToRupees(val.assessedPaise),
            GrossCollectedINR: paiseToRupees(val.grossPaise),
            RefundsINR: paiseToRupees(val.refundPaise),
            NetCollectedINR: paiseToRupees(netPaise),
            OutstandingINR: paiseToRupees(val.outstandingPaise),
            EfficiencyPercent: computeCollectionEfficiency(netPaise, val.assessedPaise),
          };
        });

      const totalAssessed = rows.reduce((s, r) => s + Number(r.TotalAssessedINR ?? 0), 0);
      const totalNet = rows.reduce((s, r) => s + Number(r.NetCollectedINR ?? 0), 0);
      summaryMetrics = [
        { label: 'Financial Years', value: String(rows.length) },
        { label: 'Total Assessed', value: formatInrMetric(totalAssessed) },
        { label: 'Net Collected', value: formatInrMetric(totalNet) },
      ];
    } else if (reportType === 'property_distribution') {
      columns = [
        { key: 'PropertyType', label: 'Property Type', widthWeight: 1.2 },
        { key: 'UsageCategory', label: 'Usage Category', widthWeight: 1.2 },
        { key: 'TotalProperties', label: 'Total', type: 'number', widthWeight: 0.8 },
        { key: 'Approved', label: 'Approved', type: 'number', widthWeight: 0.8 },
        { key: 'Pending', label: 'Pending', type: 'number', widthWeight: 0.8 },
        { key: 'Rejected', label: 'Rejected', type: 'number', widthWeight: 0.8 },
        { key: 'TotalBuiltUpSqFt', label: 'Built-Up SqFt', type: 'number', widthWeight: 1.1 },
      ];

      const buckets = new Map<
        string,
        {
          propertyType: string;
          usageCategory: string;
          total: number;
          approved: number;
          pending: number;
          rejected: number;
          builtUp: number;
        }
      >();
      for (const p of scopedProps) {
        const key = `${p.property_type}::${p.usage_category}`;
        const entry = buckets.get(key) ?? {
          propertyType: p.property_type,
          usageCategory: p.usage_category,
          total: 0,
          approved: 0,
          pending: 0,
          rejected: 0,
          builtUp: 0,
        };
        entry.total += 1;
        if (p.verification_status === 'approved') entry.approved += 1;
        else if (p.verification_status === 'pending') entry.pending += 1;
        else entry.rejected += 1;
        entry.builtUp += Number(p.built_up_area_sqft);
        buckets.set(key, entry);
      }
      rows = Array.from(buckets.values()).map((b) => ({
        PropertyType: b.propertyType,
        UsageCategory: b.usageCategory,
        TotalProperties: b.total,
        Approved: b.approved,
        Pending: b.pending,
        Rejected: b.rejected,
        TotalBuiltUpSqFt: Number(b.builtUp.toFixed(2)),
      }));
      summaryMetrics = [
        { label: 'Categories', value: String(rows.length) },
        { label: 'Total Properties', value: String(scopedProps.length) },
      ];
    } else if (reportType === 'payment_reconciliation') {
      columns = [
        { key: 'AssessmentNumber', label: 'Assessment #', widthWeight: 1.3 },
        { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.2 },
        { key: 'FinancialYear', label: 'FY', widthWeight: 0.8 },
        { key: 'TotalPayableINR', label: 'Payable (INR)', type: 'currency', widthWeight: 1 },
        { key: 'CapturedPaymentsINR', label: 'Captured (INR)', type: 'currency', widthWeight: 1 },
        { key: 'ProcessedRefundsINR', label: 'Refunds (INR)', type: 'currency', widthWeight: 1 },
        { key: 'NetCollectedINR', label: 'Net (INR)', type: 'currency', widthWeight: 1 },
        { key: 'VarianceINR', label: 'Variance (INR)', type: 'currency', widthWeight: 0.9 },
        { key: 'ReconciliationStatus', label: 'Status', widthWeight: 0.9 },
      ];

      let matchedCount = 0;
      let discrepancyCount = 0;

      rows = validAssessments
        .filter((a) => {
          if (!term) return true;
          const prop = propMap.get(a.property_id);
          return (
            a.assessment_number.toLowerCase().includes(term) ||
            (prop?.property_number ?? '').toLowerCase().includes(term)
          );
        })
        .map((a) => {
          const prop = propMap.get(a.property_id);
          const bal = balances.get(a.id)!;
          const recordedPaidPaise = toPaise(a.amount_paid);
          const variancePaise = bal.netPaidPaise - recordedPaidPaise;
          const status = variancePaise === 0 ? 'matched' : 'discrepancy';
          if (status === 'matched') matchedCount += 1;
          else discrepancyCount += 1;
          return {
            AssessmentNumber: a.assessment_number,
            PropertyNumber: prop?.property_number ?? '—',
            FinancialYear: a.financial_year,
            TotalPayableINR: paiseToRupees(bal.totalPayablePaise),
            CapturedPaymentsINR: paiseToRupees(bal.grossCapturedPaise),
            ProcessedRefundsINR: paiseToRupees(bal.processedRefundPaise),
            NetCollectedINR: paiseToRupees(bal.netPaidPaise),
            RecordedPaidINR: paiseToRupees(recordedPaidPaise),
            ComputedOutstandingINR: paiseToRupees(bal.outstandingPaise),
            VarianceINR: paiseToRupees(variancePaise),
            ReconciliationStatus: status,
          };
        });

      summaryMetrics = [
        { label: 'Audited Assessments', value: String(rows.length) },
        { label: 'Matched', value: String(matchedCount) },
        { label: 'Discrepancies', value: String(discrepancyCount) },
      ];
    } else if (reportType === 'defaulters') {
      columns = [
        { key: 'AssessmentNumber', label: 'Assessment #', widthWeight: 1.2 },
        { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.1 },
        { key: 'CitizenName', label: 'Citizen', widthWeight: 1.2 },
        { key: 'Ward', label: 'Ward', widthWeight: 1.2 },
        { key: 'FinancialYear', label: 'FY', widthWeight: 0.8 },
        { key: 'OutstandingINR', label: 'Outstanding (INR)', type: 'currency', widthWeight: 1.1 },
        { key: 'DueDate', label: 'Due Date', type: 'date', widthWeight: 0.9 },
        { key: 'OverdueDays', label: 'Overdue Days', type: 'number', widthWeight: 0.8 },
      ];

      const todayLocal = formatIsoInTimeZone(new Date().toISOString(), window.timezone);
      const todayMs = Date.parse(`${todayLocal}T00:00:00Z`);
      let totalDuePaise = 0;

      rows = validAssessments
        .filter((a) => {
          const bal = balances.get(a.id);
          if (!bal || bal.outstandingPaise <= 0) return false;
          return a.status === 'overdue' || a.due_date < todayLocal;
        })
        .map((a) => {
          const bal = balances.get(a.id)!;
          const prop = propMap.get(a.property_id);
          const ward = prop ? wardMap.get(prop.ward_id) : undefined;
          const citizen = citizenMap.get(a.owner_id);
          const dueMs = Date.parse(`${a.due_date}T00:00:00Z`);
          const overdueDays = Math.max(0, Math.floor((todayMs - dueMs) / 86_400_000));
          totalDuePaise += bal.outstandingPaise;
          return {
            AssessmentNumber: a.assessment_number,
            PropertyNumber: prop?.property_number ?? '—',
            CitizenName: citizen?.full_name ?? 'Citizen',
            CitizenEmail: citizen?.email ?? '',
            Ward: ward ? `${ward.code} — ${ward.name}` : 'Unknown',
            FinancialYear: a.financial_year,
            OutstandingINR: paiseToRupees(bal.outstandingPaise),
            DueDate: a.due_date,
            OverdueDays: overdueDays,
          };
        })
        .filter((r) => {
          if (!term) return true;
          return (
            String(r.AssessmentNumber).toLowerCase().includes(term) ||
            String(r.PropertyNumber).toLowerCase().includes(term) ||
            String(r.CitizenName).toLowerCase().includes(term)
          );
        })
        .sort((a, b) => b.OverdueDays - a.OverdueDays);

      summaryMetrics = [
        { label: 'Defaulter Accounts', value: String(rows.length) },
        { label: 'Total Overdue Balance', value: formatInrMetric(paiseToRupees(totalDuePaise)) },
      ];
    } else {
      // tax_assessment & outstanding_dues
      columns = [
        { key: 'AssessmentNumber', label: 'Assessment #', widthWeight: 1.3 },
        { key: 'PropertyNumber', label: 'Property #', widthWeight: 1.2 },
        { key: 'FinancialYear', label: 'FY', widthWeight: 0.8 },
        { key: 'TotalPayableINR', label: 'Payable (INR)', type: 'currency', widthWeight: 1 },
        { key: 'PaidINR', label: 'Net Paid (INR)', type: 'currency', widthWeight: 1 },
        { key: 'OutstandingINR', label: 'Outstanding (INR)', type: 'currency', widthWeight: 1 },
        { key: 'DueDate', label: 'Due Date', type: 'date', widthWeight: 0.9 },
        { key: 'Status', label: 'Status', widthWeight: 0.9 },
      ];

      let sumPayablePaise = 0;
      let sumPaidPaise = 0;
      let sumOutstandingPaise = 0;

      rows = validAssessments
        .filter((a) => {
          const bal = balances.get(a.id)!;
          if (reportType === 'outstanding_dues' && bal.outstandingPaise <= 0) return false;
          if (!term) return true;
          const prop = propMap.get(a.property_id);
          return (
            a.assessment_number.toLowerCase().includes(term) ||
            (prop?.property_number ?? '').toLowerCase().includes(term)
          );
        })
        .map((a) => {
          const bal = balances.get(a.id)!;
          const prop = propMap.get(a.property_id);
          sumPayablePaise += bal.totalPayablePaise;
          sumPaidPaise += bal.netPaidPaise;
          sumOutstandingPaise += bal.outstandingPaise;
          return {
            AssessmentNumber: a.assessment_number,
            PropertyNumber: prop?.property_number ?? '—',
            FinancialYear: a.financial_year,
            TotalPayableINR: paiseToRupees(bal.totalPayablePaise),
            PaidINR: paiseToRupees(bal.netPaidPaise),
            OutstandingINR: paiseToRupees(bal.outstandingPaise),
            DueDate: a.due_date,
            Status: a.status,
          };
        });

      summaryMetrics = [
        { label: 'Assessments', value: String(rows.length) },
        { label: 'Total Payable', value: formatInrMetric(paiseToRupees(sumPayablePaise)) },
        { label: 'Net Paid', value: formatInrMetric(paiseToRupees(sumPaidPaise)) },
        { label: 'Outstanding', value: formatInrMetric(paiseToRupees(sumOutstandingPaise)) },
      ];
    }

    if (rows.length > env.REPORT_MAX_ROWS) {
      throw new BadRequestError(
        `Report dataset (${rows.length} rows) exceeds maximum export limit (${env.REPORT_MAX_ROWS} rows). Narrow your filters.`,
        'EXPORT_LIMIT_EXCEEDED',
      );
    }

    const generatedAt = new Intl.DateTimeFormat('en-IN', {
      timeZone: window.timezone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());

    return {
      reportType,
      title: catalogItem.name,
      description: catalogItem.description,
      generatedAt,
      timezone: window.timezone,
      financialYear: filters.financialYear,
      appliedFilters: buildAppliedFilterLabels(filters, window),
      columns,
      rows,
      summaryMetrics,
    };
  },

  async renderFormattedOutput(
    payload: RenderReportPayload,
    format: ReportOutputFormat,
  ): Promise<{ buffer: Buffer; mimeType: string; extension: string }> {
    if (format === 'csv') {
      const csv = renderCsvReport(payload.columns, payload.rows);
      return {
        buffer: Buffer.from(csv, 'utf8'),
        mimeType: 'text/csv; charset=utf-8',
        extension: 'csv',
      };
    }

    if (format === 'xlsx') {
      const xlsx = await renderXlsxReport(payload);
      return {
        buffer: xlsx,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extension: 'xlsx',
      };
    }

    if (format === 'pdf') {
      const pdf = await renderPdfReport(payload);
      return {
        buffer: pdf,
        mimeType: 'application/pdf',
        extension: 'pdf',
      };
    }

    const json = JSON.stringify(
      {
        reportType: payload.reportType,
        title: payload.title,
        generatedAt: payload.generatedAt,
        timezone: payload.timezone,
        financialYear: payload.financialYear ?? null,
        appliedFilters: payload.appliedFilters,
        summaryMetrics: payload.summaryMetrics,
        recordCount: payload.rows.length,
        rows: payload.rows,
      },
      null,
      2,
    );
    return {
      buffer: Buffer.from(json, 'utf8'),
      mimeType: 'application/json',
      extension: 'json',
    };
  },

  async executeReportJob(
    jobId: string,
    actor: AuthenticatedUser,
    rawType: AnyReportType,
    outputFormat: ReportOutputFormat,
    filters: ReportFilterOptions,
  ): Promise<ReportJobRecord> {
    const adminClient = getSupabaseAdminClient();
    const canonicalType = normalizeReportType(rawType);

    try {
      await reportRepository.updateJob(adminClient, jobId, { status: 'processing' });

      const payload = await this.buildReportPayload(canonicalType, filters);
      const rendered = await this.renderFormattedOutput(payload, outputFormat);

      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const safeBase = sanitizeFilenameSegment(`nivara-${canonicalType}-${dateStamp}`);
      const fileName = `${safeBase}-${jobId.slice(0, 8)}.${rendered.extension}`;
      const storagePath = `reports/${actor.id}/${jobId}/${fileName}`;

      const { error: uploadErr } = await adminClient.storage
        .from(env.REPORT_STORAGE_BUCKET)
        .upload(storagePath, rendered.buffer, {
          contentType: rendered.mimeType,
          upsert: true,
        });

      if (uploadErr) {
        throw new BadRequestError('Failed to store generated report file', 'REPORT_STORAGE_ERROR');
      }

      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + env.REPORT_RETENTION_DAYS * 86_400_000,
      ).toISOString();

      const completed = await reportRepository.updateJob(adminClient, jobId, {
        status: 'completed',
        file_path: storagePath,
        file_name: fileName,
        mime_type: rendered.mimeType,
        file_size_bytes: rendered.buffer.byteLength,
        record_count: payload.rows.length,
        completed_at: now.toISOString(),
        expires_at: expiresAt,
        error_message: null,
      });

      return completed;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report generation failed';
      logger.error({ jobId, error: msg }, 'Report job failed');
      return reportRepository.updateJob(adminClient, jobId, {
        status: 'failed',
        error_message: msg,
        completed_at: new Date().toISOString(),
      });
    }
  },

  async createReportJob(
    actor: AuthenticatedUser,
    input: {
      reportType: AnyReportType;
      outputFormat: ReportOutputFormat;
      filters: ReportFilterOptions;
      async?: boolean;
    },
    ipAddress?: string | null,
  ): Promise<{ job: ReportJobRecord; isAsync: boolean }> {
    const canonicalType = normalizeReportType(input.reportType);
    // Validate date bounds eagerly before queuing
    resolveDateWindow(input.filters);

    const adminClient = getSupabaseAdminClient();
    const job = await reportRepository.createJob(adminClient, {
      report_type: canonicalType,
      requested_by: actor.id,
      filters: input.filters as Record<string, unknown>,
      output_format: input.outputFormat,
      status: 'queued',
    });

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'report.generate',
      entityType: 'report_job',
      entityId: job.id,
      details: {
        reportType: canonicalType,
        outputFormat: input.outputFormat,
        filters: input.filters,
      },
      ipAddress,
    });

    if (input.async) {
      setImmediate(() => {
        void this.executeReportJob(
          job.id,
          actor,
          canonicalType,
          input.outputFormat,
          input.filters,
        );
      });
      return { job, isAsync: true };
    }

    const completedJob = await this.executeReportJob(
      job.id,
      actor,
      canonicalType,
      input.outputFormat,
      input.filters,
    );
    return { job: completedJob, isAsync: false };
  },

  async listReportJobs(params: {
    page: number;
    limit: number;
    reportType?: AnyReportType;
    status?: ReportJobStatus;
    format?: ReportOutputFormat;
  }) {
    const adminClient = getSupabaseAdminClient();
    const canonicalType = params.reportType ? normalizeReportType(params.reportType) : undefined;
    const [result, profilesRes] = await Promise.all([
      reportRepository.listJobs(adminClient, {
        ...params,
        reportType: canonicalType,
      }),
      adminClient.from('profiles').select('id, full_name, email'),
    ]);

    const userMap = new Map(
      ((profilesRes.data ?? []) as Array<{ id: string; full_name: string; email: string }>).map(
        (p) => [p.id, p],
      ),
    );

    return {
      total: result.total,
      items: result.items.map((job) => ({
        ...job,
        requested_by_name: userMap.get(job.requested_by)?.full_name ?? 'Administrator',
        requested_by_email: userMap.get(job.requested_by)?.email ?? '',
      })),
    };
  },

  async getReportJob(jobId: string) {
    const adminClient = getSupabaseAdminClient();
    const job = await reportRepository.findJobById(adminClient, jobId);
    if (!job) throw new NotFoundError('Report job not found');
    return job;
  },

  async downloadReportJob(
    actor: AuthenticatedUser,
    jobId: string,
    mode: 'stream' | 'signed-url',
    ipAddress?: string | null,
  ) {
    const adminClient = getSupabaseAdminClient();
    const job = await reportRepository.findJobById(adminClient, jobId);
    if (!job) throw new NotFoundError('Report job not found');

    if (job.status !== 'completed' || !job.file_path) {
      throw new BadRequestError('Report file is not ready for download', 'REPORT_NOT_READY');
    }

    if (job.expires_at && Date.parse(job.expires_at) < Date.now()) {
      throw new BadRequestError('This generated report file has expired', 'REPORT_EXPIRED');
    }

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'report.download',
      entityType: 'report_job',
      entityId: job.id,
      details: {
        reportType: job.report_type,
        outputFormat: job.output_format,
        mode,
      },
      ipAddress,
    });

    if (mode === 'signed-url') {
      const { data, error } = await adminClient.storage
        .from(env.REPORT_STORAGE_BUCKET)
        .createSignedUrl(job.file_path, env.SIGNED_URL_TTL_SECONDS);

      if (error || !data?.signedUrl) {
        throw new BadRequestError('Failed to generate signed report URL', 'SIGNED_URL_FAILED');
      }

      return {
        mode: 'signed-url' as const,
        signedUrl: data.signedUrl,
        expiresInSeconds: env.SIGNED_URL_TTL_SECONDS,
        fileName: job.file_name ?? `nivara-${job.report_type}.${job.output_format}`,
        mimeType: job.mime_type ?? 'application/octet-stream',
      };
    }

    const { data: blob, error: dlErr } = await adminClient.storage
      .from(env.REPORT_STORAGE_BUCKET)
      .download(job.file_path);

    if (dlErr || !blob) {
      throw new NotFoundError('Stored report file could not be retrieved');
    }

    const buffer = Buffer.from(await blob.arrayBuffer());
    return {
      mode: 'stream' as const,
      buffer,
      fileName: job.file_name ?? `nivara-${job.report_type}.${job.output_format}`,
      mimeType: job.mime_type ?? 'application/octet-stream',
    };
  },

  async deleteReportJob(
    actor: AuthenticatedUser,
    jobId: string,
    ipAddress?: string | null,
  ): Promise<void> {
    const adminClient = getSupabaseAdminClient();
    const job = await reportRepository.findJobById(adminClient, jobId);
    if (!job) throw new NotFoundError('Report job not found');

    if (job.file_path) {
      await adminClient.storage.from(env.REPORT_STORAGE_BUCKET).remove([job.file_path]);
    }

    await reportRepository.deleteJob(adminClient, jobId);

    await auditRepository.record(adminClient, {
      actorId: actor.id,
      action: 'report.delete',
      entityType: 'report_job',
      entityId: jobId,
      details: { reportType: job.report_type },
      ipAddress,
    });
  },

  async cleanupExpiredReports(): Promise<{ deletedCount: number }> {
    const adminClient = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();
    const expired = await reportRepository.listExpiredJobs(adminClient, nowIso);
    if (expired.length === 0) {
      return { deletedCount: 0 };
    }

    const paths = expired.map((j) => j.file_path).filter((p): p is string => Boolean(p));
    if (paths.length > 0) {
      await adminClient.storage.from(env.REPORT_STORAGE_BUCKET).remove(paths);
    }

    for (const job of expired) {
      await reportRepository.deleteJob(adminClient, job.id);
    }

    return { deletedCount: expired.length };
  },
};
