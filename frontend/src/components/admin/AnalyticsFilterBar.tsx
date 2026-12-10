import { Download, Filter, RotateCcw, X } from 'lucide-react';
import { Button, OutlineButton, PrimaryButton } from '../ui/Button';
import { PremiumCard } from '../ui/Card';
import { FilterDropdown } from '../ui/FilterDropdown';
import { Input } from '../ui/Input';
import type { AnalyticsFilterParams, WardAnalytics } from '../../types/portal';

const FINANCIAL_YEAR_OPTIONS = [
  { label: 'All Financial Years', value: '' },
  { label: 'FY 2026-2027', value: '2026-2027' },
  { label: 'FY 2025-2026', value: '2025-2026' },
  { label: 'FY 2024-2025', value: '2024-2025' },
] as const;

const QUARTER_OPTIONS = [
  { label: 'All Quarters', value: '' },
  { label: 'Q1 (Apr–Jun)', value: 'Q1' },
  { label: 'Q2 (Jul–Sep)', value: 'Q2' },
  { label: 'Q3 (Oct–Dec)', value: 'Q3' },
  { label: 'Q4 (Jan–Mar)', value: 'Q4' },
] as const;

const PROPERTY_TYPE_OPTIONS = [
  { label: 'All Property Types', value: '' },
  { label: 'Residential', value: 'residential' },
  { label: 'Commercial', value: 'commercial' },
  { label: 'Industrial', value: 'industrial' },
  { label: 'Mixed Use', value: 'mixed_use' },
  { label: 'Vacant Land', value: 'vacant_land' },
] as const;

const ASSESSMENT_STATUS_OPTIONS = [
  { label: 'All Assessment Statuses', value: '' },
  { label: 'Unpaid', value: 'unpaid' },
  { label: 'Partially Paid', value: 'partially_paid' },
  { label: 'Paid', value: 'paid' },
  { label: 'Overdue', value: 'overdue' },
  { label: 'Cancelled', value: 'cancelled' },
] as const;

const PAYMENT_STATUS_OPTIONS = [
  { label: 'All Payment Statuses', value: '' },
  { label: 'Captured (Verified)', value: 'verified' },
  { label: 'Pending', value: 'pending' },
  { label: 'Created', value: 'created' },
  { label: 'Authorized', value: 'authorized' },
  { label: 'Failed', value: 'failed' },
  { label: 'Refunded', value: 'refunded' },
  { label: 'Partially Refunded', value: 'partially_refunded' },
] as const;

export interface AnalyticsFilterBarProps {
  draft: AnalyticsFilterParams;
  applied: AnalyticsFilterParams;
  wards: WardAnalytics[];
  onDraftChange: (next: AnalyticsFilterParams) => void;
  onApply: () => void;
  onReset: () => void;
  onClearSingle: (key: keyof AnalyticsFilterParams) => void;
  onExportFiltered?: (format: 'csv' | 'xlsx' | 'pdf') => void;
  exportingFormat?: 'csv' | 'xlsx' | 'pdf' | null;
  timezoneLabel?: string;
}

const FILTER_LABELS: Record<keyof AnalyticsFilterParams, string> = {
  from: 'From',
  to: 'To',
  financialYear: 'FY',
  month: 'Month',
  quarter: 'Quarter',
  wardId: 'Ward',
  propertyType: 'Property Type',
  assessmentStatus: 'Assessment Status',
  paymentStatus: 'Payment Status',
  timezone: 'Timezone',
};

export function AnalyticsFilterBar({
  draft,
  applied,
  wards,
  onDraftChange,
  onApply,
  onReset,
  onClearSingle,
  onExportFiltered,
  exportingFormat,
  timezoneLabel = 'Asia/Kolkata',
}: AnalyticsFilterBarProps) {
  const updateField = <K extends keyof AnalyticsFilterParams>(
    key: K,
    value: AnalyticsFilterParams[K],
  ) => {
    onDraftChange({ ...draft, [key]: value });
  };

  const wardNameById = new Map(wards.map((w) => [w.wardId, `${w.wardCode} — ${w.wardName}`]));

  const activeChips = (Object.keys(applied) as Array<keyof AnalyticsFilterParams>)
    .filter((k) => k !== 'timezone' && Boolean(applied[k]))
    .map((k) => ({
      key: k,
      label: FILTER_LABELS[k],
      value:
        k === 'wardId'
          ? (wardNameById.get(String(applied[k])) ?? String(applied[k]))
          : String(applied[k]),
    }));

  return (
    <PremiumCard interactive={false} className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-[var(--color-border)] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
            <Filter className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="type-h4 text-[var(--color-text-primary)]">Analytics Filters</h2>
            <p className="type-caption text-[var(--color-text-muted)]">
              Timezone: {timezoneLabel} · Financial Year starts April 1
            </p>
          </div>
        </div>

        {onExportFiltered && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              loading={exportingFormat === 'csv'}
              onClick={() => onExportFiltered('csv')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={exportingFormat === 'xlsx'}
              onClick={() => onExportFiltered('xlsx')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export XLSX
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={exportingFormat === 'pdf'}
              onClick={() => onExportFiltered('pdf')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export PDF
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <Input
          label="From Date"
          type="date"
          value={draft.from ?? ''}
          onChange={(e) => updateField('from', e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={draft.to ?? ''}
          onChange={(e) => updateField('to', e.target.value)}
        />
        <FilterDropdown
          label="Financial Year"
          value={draft.financialYear ?? ''}
          onChange={(val) => updateField('financialYear', val)}
          options={FINANCIAL_YEAR_OPTIONS}
        />
        <FilterDropdown
          label="Quarter"
          value={draft.quarter ?? ''}
          onChange={(val) => updateField('quarter', val as AnalyticsFilterParams['quarter'])}
          options={QUARTER_OPTIONS}
        />
        <Input
          label="Month"
          type="month"
          value={draft.month ?? ''}
          onChange={(e) => updateField('month', e.target.value)}
        />
        <FilterDropdown
          label="Ward"
          value={draft.wardId ?? ''}
          onChange={(val) => updateField('wardId', val)}
          options={[
            { label: 'All Wards', value: '' },
            ...wards.map((w) => ({
              label: `${w.wardCode} — ${w.wardName}`,
              value: w.wardId,
            })),
          ]}
        />
        <FilterDropdown
          label="Property Type"
          value={draft.propertyType ?? ''}
          onChange={(val) => updateField('propertyType', val as AnalyticsFilterParams['propertyType'])}
          options={PROPERTY_TYPE_OPTIONS}
        />
        <FilterDropdown
          label="Assessment Status"
          value={draft.assessmentStatus ?? ''}
          onChange={(val) =>
            updateField('assessmentStatus', val as AnalyticsFilterParams['assessmentStatus'])
          }
          options={ASSESSMENT_STATUS_OPTIONS}
        />
        <FilterDropdown
          label="Payment Status"
          value={draft.paymentStatus ?? ''}
          onChange={(val) =>
            updateField('paymentStatus', val as AnalyticsFilterParams['paymentStatus'])
          }
          options={PAYMENT_STATUS_OPTIONS}
        />
        <div className="flex items-end gap-2">
          <PrimaryButton size="sm" fullWidth onClick={onApply}>
            Apply Filters
          </PrimaryButton>
          <OutlineButton size="sm" onClick={onReset} aria-label="Reset Filters">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </OutlineButton>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2 pt-1"
          aria-label="Selected filter indicators"
        >
          <span className="text-xs font-medium text-[var(--color-text-muted)]">Active:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] px-2.5 py-1 text-xs font-medium text-[var(--color-emerald-primary)]"
            >
              <span>
                {chip.label}: {chip.value}
              </span>
              <button
                type="button"
                onClick={() => onClearSingle(chip.key)}
                aria-label={`Clear ${chip.label} filter`}
                className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
    </PremiumCard>
  );
}
