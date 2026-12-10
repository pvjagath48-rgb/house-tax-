import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { forwardRef, type ReactNode } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface BaseButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  children?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-emerald-primary)] text-[var(--color-text-inverse)] border border-transparent hover:bg-[#19f09c] hover:shadow-[var(--shadow-emerald-glow)]',
  secondary:
    'bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[#1b2620]',
  outline:
    'bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border-strong)] hover:border-[var(--color-emerald-primary)] hover:text-[var(--color-emerald-primary)]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-2 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[48px] px-6 py-3 text-base',
};

export const Button = forwardRef<HTMLButtonElement, BaseButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    leftIcon,
    rightIcon,
    fullWidth = false,
    className,
    type = 'button',
    children,
    ...rest
  },
  ref,
) {
  const reducedMotion = useReducedMotion();
  const isDisabled = Boolean(disabled || loading);

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      whileHover={!isDisabled && !reducedMotion ? { y: -1 } : undefined}
      whileTap={!isDisabled && !reducedMotion ? { scale: 0.98 } : undefined}
      transition={{ duration: 0.16 }}
      className={cn(
        'type-label inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </motion.button>
  );
});

export function PrimaryButton(props: Omit<BaseButtonProps, 'variant'>) {
  return <Button variant="primary" {...props} />;
}

export function SecondaryButton(props: Omit<BaseButtonProps, 'variant'>) {
  return <Button variant="secondary" {...props} />;
}

export function OutlineButton(props: Omit<BaseButtonProps, 'variant'>) {
  return <Button variant="outline" {...props} />;
}

export interface IconButtonProps extends Omit<
  BaseButtonProps,
  'children' | 'leftIcon' | 'rightIcon'
> {
  icon: ReactNode;
  'aria-label': string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, variant = 'secondary', className, ...rest },
  ref,
) {
  return (
    <Button
      ref={ref}
      variant={variant}
      className={cn('h-11 w-11 min-h-[44px] p-0', className)}
      {...rest}
    >
      {icon}
    </Button>
  );
});

export interface LoadingButtonProps extends BaseButtonProps {
  loadingText?: string;
}

export function LoadingButton({ loading, loadingText, children, ...rest }: LoadingButtonProps) {
  return (
    <Button loading={loading} {...rest}>
      {loading && loadingText ? loadingText : children}
    </Button>
  );
}
