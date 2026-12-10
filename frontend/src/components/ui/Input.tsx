import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { FormField } from './FormField';
import { controlClasses } from './fieldStyles';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  isValid?: boolean;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    hint,
    error,
    isValid,
    required,
    leftAdornment,
    rightAdornment,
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
      {leftAdornment && (
        <span className="pointer-events-none absolute left-3.5 text-[var(--color-text-muted)]">
          {leftAdornment}
        </span>
      )}
      <input
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={cn(
          controlClasses(Boolean(error), isValid),
          Boolean(leftAdornment) && 'pl-10',
          Boolean(rightAdornment) && 'pr-10',
          className,
        )}
        {...rest}
      />
      {rightAdornment && (
        <span className="absolute right-3 flex items-center text-[var(--color-text-muted)]">
          {rightAdornment}
        </span>
      )}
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
