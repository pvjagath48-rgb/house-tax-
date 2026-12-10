import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';
import { FormField } from './FormField';
import { controlClasses } from './fieldStyles';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  isValid?: boolean;
  wrapperClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { id, label, hint, error, isValid, required, wrapperClassName, className, rows = 4, ...rest },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  const control = (
    <textarea
      ref={ref}
      id={fieldId}
      rows={rows}
      required={required}
      aria-invalid={Boolean(error) || undefined}
      aria-describedby={describedBy}
      className={cn(controlClasses(Boolean(error), isValid), 'min-h-[104px] resize-y', className)}
      {...rest}
    />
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
