import { motion, useMotionValue, useSpring, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { forwardRef, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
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
  magnetic?: boolean;
  children?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-lime)] text-[var(--color-text-inverse)] border border-transparent hover:bg-[var(--color-lime-hover)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.12)]',
  secondary:
    'bg-[var(--color-surface-elevated)] text-[var(--color-metal-light)] border border-[var(--color-border-strong)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-secondary)]',
  outline:
    'bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border-strong)] hover:border-[var(--color-lime)] hover:text-[var(--color-lime)]',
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
    magnetic = true,
    className,
    type = 'button',
    style,
    onPointerMove,
    onPointerLeave,
    children,
    ...rest
  },
  ref,
) {
  const reducedMotion = useReducedMotion();
  const isDisabled = Boolean(disabled || loading);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.25 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.25 });
  const rectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);

  const handlePointerEnter = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!magnetic || reducedMotion || isDisabled || event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    rectRef.current = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event);
    if (!magnetic || reducedMotion || isDisabled || event.pointerType === 'touch') return;
    const rect = rectRef.current ?? event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    rectRef.current = rect;
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    rawX.set(Math.max(-6, Math.min(6, relX * 12)));
    rawY.set(Math.max(-5, Math.min(5, relY * 10)));
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(event);
    rectRef.current = null;
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      data-magnetic={magnetic && !isDisabled ? 'true' : undefined}
      data-cursor-label={rest['data-cursor-label' as keyof typeof rest] ?? 'OPEN'}
      whileHover={!isDisabled && !reducedMotion ? { y: -1 } : undefined}
      whileTap={!isDisabled && !reducedMotion ? { scale: 0.98 } : undefined}
      transition={{ duration: 0.16 }}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        magnetic && !reducedMotion && !isDisabled
          ? { ...style, x: springX, y: springY }
          : style
      }
      className={cn(
        'type-label inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-sm)] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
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
