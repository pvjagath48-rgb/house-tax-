import { cn } from '../../utils/cn';

export function controlClasses(hasError?: boolean, hasSuccess?: boolean): string {
  return cn(
    'w-full min-h-[44px] rounded-[var(--radius-md)] border bg-[var(--color-bg-secondary)] px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] transition-colors duration-200 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
    hasError
      ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/25'
      : hasSuccess
        ? 'border-[var(--color-success)] focus:border-[var(--color-success)] focus:ring-[var(--color-success)]/25'
        : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] focus:border-[var(--color-emerald-primary)] focus:ring-[var(--color-emerald-primary)]/20',
  );
}
