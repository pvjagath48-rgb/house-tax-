import { cn } from '../../utils/cn';

const STATUS_STYLES: Record<string, string> = {
  approved:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  verified:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  captured:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  completed:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  matched:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  paid: 'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  active:
    'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success)]',
  inactive: 'border-[var(--color-border-strong)] bg-white/5 text-[var(--color-text-muted)]',
  pending:
    'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  queued:
    'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  processing:
    'border-[var(--color-info)]/40 bg-[var(--color-info-bg)] text-[var(--color-info)]',
  authorized:
    'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  unpaid:
    'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  partially_paid:
    'border-[var(--color-info)]/40 bg-[var(--color-info-bg)] text-[var(--color-info)]',
  partially_refunded:
    'border-[var(--color-info)]/40 bg-[var(--color-info-bg)] text-[var(--color-info)]',
  refunded:
    'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  created: 'border-[var(--color-info)]/40 bg-[var(--color-info-bg)] text-[var(--color-info)]',
  rejected: 'border-[var(--color-error)]/40 bg-[var(--color-error-bg)] text-[var(--color-error)]',
  discrepancy:
    'border-[var(--color-error)]/40 bg-[var(--color-error-bg)] text-[var(--color-error)]',
  overdue: 'border-[var(--color-error)]/40 bg-[var(--color-error-bg)] text-[var(--color-error)]',
  failed: 'border-[var(--color-error)]/40 bg-[var(--color-error-bg)] text-[var(--color-error)]',
  cancelled: 'border-[var(--color-border-strong)] bg-white/5 text-[var(--color-text-muted)]',
};

export function StatusBadge({ status, className }: { status?: string; className?: string }) {
  const safeStatus = status ?? 'unknown';
  const label = safeStatus.replace(/_/g, ' ');
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize',
        STATUS_STYLES[safeStatus] ??
          'border-[var(--color-border)] bg-white/5 text-[var(--color-text-secondary)]',
        className,
      )}
    >
      {label}
    </span>
  );
}
