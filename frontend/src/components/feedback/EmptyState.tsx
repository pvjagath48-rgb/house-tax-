import { FolderOpen, AlertOctagon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { OutlineButton } from '../ui/Button';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] px-6 py-12 text-center',
        className,
      )}
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
        {icon ?? <FolderOpen className="h-5 w-5" aria-hidden="true" />}
      </span>
      <h3 className="type-h4 mt-4 text-[var(--color-text-primary)]">{title}</h3>
      <p className="type-body-sm mt-2 max-w-md text-[var(--color-text-secondary)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Unable to load data',
  description = 'The service could not complete your request right now. Please try again.',
  onRetry,
  retryLabel = 'Try Again',
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-error)]/30 bg-[var(--color-error-bg)] px-6 py-10 text-center',
        className,
      )}
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-error)]/30 bg-[var(--color-surface)] text-[var(--color-error)]">
        <AlertOctagon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="type-h4 mt-4 text-[var(--color-text-primary)]">{title}</h3>
      <p className="type-body-sm mt-2 max-w-md text-[var(--color-text-secondary)]">{description}</p>
      {onRetry && (
        <div className="mt-5">
          <OutlineButton onClick={onRetry}>{retryLabel}</OutlineButton>
        </div>
      )}
    </div>
  );
}
