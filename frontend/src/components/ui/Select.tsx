import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';
import { FormField } from './FormField';
import { controlClasses } from './fieldStyles';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  isValid?: boolean;
  options: readonly SelectOption[];
  placeholder?: string;
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    id,
    label,
    hint,
    error,
    isValid,
    required,
    options,
    placeholder,
    wrapperClassName,
    className,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  const control = (
    <div className="relative flex items-center">
      <select
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={cn(controlClasses(Boolean(error), isValid), 'appearance-none pr-10', className)}
        {...rest}
      >
        {placeholder && (
          <option value="" className="bg-[var(--color-surface)] text-[var(--color-text-muted)]">
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="bg-[var(--color-surface)] text-[var(--color-text-primary)]"
          >
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 h-4 w-4 text-[var(--color-text-secondary)]"
        aria-hidden="true"
      />
    </div>
  );

  if (!label) return control;

  return (
    <FormField
      id={fieldId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={wrapperClassName}
    >
      {control}
    </FormField>
  );
});
