import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

export function FormField({
  id,
  label,
  required,
  hint,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="type-body-sm font-medium text-[var(--color-text-primary)]">
        {label}
        {required && (
          <span className="ml-1 text-[var(--color-emerald-primary)]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-[var(--color-error)]">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-[var(--color-text-muted)]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
