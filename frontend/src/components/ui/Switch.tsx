import { useId } from 'react';
import { cn } from '../../utils/cn';

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  id,
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: SwitchProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className={cn('flex min-h-[44px] items-center justify-between gap-4', className)}>
      <label
        htmlFor={fieldId}
        className={cn('cursor-pointer select-none', disabled && 'cursor-not-allowed opacity-50')}
      >
        <span className="type-body-sm block font-medium text-[var(--color-text-primary)]">
          {label}
        </span>
        {description && (
          <span className="block text-xs text-[var(--color-text-secondary)]">{description}</span>
        )}
      </label>

      <button
        id={fieldId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
          checked
            ? 'border-[var(--color-emerald-primary)] bg-[var(--color-emerald-primary)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)]',
        )}
      >
        <span
          className={cn(
            'inline-block h-5 w-5 transform rounded-full transition-transform duration-200',
            checked
              ? 'translate-x-6 bg-[var(--color-text-inverse)]'
              : 'translate-x-1 bg-[var(--color-text-secondary)]',
          )}
        />
      </button>
    </div>
  );
}
