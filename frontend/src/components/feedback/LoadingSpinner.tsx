import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const SPINNER_SIZES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
} as const;

export function LoadingSpinner({ size = 'md', label = 'Loading', className }: LoadingSpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2.5', className)}
    >
      <Loader2
        className={cn('animate-spin text-[var(--color-emerald-primary)]', SPINNER_SIZES[size])}
        aria-hidden="true"
      />
      <span className="type-body-sm text-[var(--color-text-secondary)]">{label}</span>
    </span>
  );
}
