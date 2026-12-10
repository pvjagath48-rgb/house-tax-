import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type FeedbackTone = 'success' | 'warning' | 'error' | 'info';

export interface AlertProps {
  tone?: FeedbackTone;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

const TONE_MAP: Record<FeedbackTone, { container: string; iconColor: string; Icon: typeof Info }> =
  {
    success: {
      container: 'border-[var(--color-success)]/35 bg-[var(--color-success-bg)]',
      iconColor: 'text-[var(--color-success)]',
      Icon: CheckCircle2,
    },
    warning: {
      container: 'border-[var(--color-warning)]/35 bg-[var(--color-warning-bg)]',
      iconColor: 'text-[var(--color-warning)]',
      Icon: AlertTriangle,
    },
    error: {
      container: 'border-[var(--color-error)]/35 bg-[var(--color-error-bg)]',
      iconColor: 'text-[var(--color-error)]',
      Icon: AlertCircle,
    },
    info: {
      container: 'border-[var(--color-info)]/35 bg-[var(--color-info-bg)]',
      iconColor: 'text-[var(--color-info)]',
      Icon: Info,
    },
  };

export function Alert({ tone = 'info', title, description, action, className }: AlertProps) {
  const { container, iconColor, Icon } = TONE_MAP[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col gap-3 rounded-[var(--radius-md)] border p-4 sm:flex-row sm:items-start sm:justify-between',
        container,
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} aria-hidden="true" />
        <div>
          <p className="type-label text-[var(--color-text-primary)]">{title}</p>
          {description && (
            <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
