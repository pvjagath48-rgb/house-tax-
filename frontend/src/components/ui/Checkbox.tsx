import { Check } from 'lucide-react';
import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { id, label, description, className, disabled, ...rest },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <label
      htmlFor={fieldId}
      className={cn(
        'group inline-flex min-h-[44px] cursor-pointer items-start gap-3 py-1 select-none',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          ref={ref}
          id={fieldId}
          type="checkbox"
          disabled={disabled}
          className="peer sr-only"
          {...rest}
        />
        <span className="flex h-5 w-5 items-center justify-center rounded-[6px] border border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] transition-colors peer-checked:border-[var(--color-emerald-primary)] peer-checked:bg-[var(--color-emerald-primary)] peer-checked:[&>svg]:opacity-100 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-emerald-primary)]">
          <Check
            className="h-3.5 w-3.5 text-[var(--color-text-inverse)] opacity-0 transition-opacity"
            aria-hidden="true"
          />
        </span>
      </span>
      <span className="flex flex-col">
        <span className="type-body-sm font-medium text-[var(--color-text-primary)]">{label}</span>
        {description && (
          <span className="text-xs text-[var(--color-text-secondary)]">{description}</span>
        )}
      </span>
    </label>
  );
});
