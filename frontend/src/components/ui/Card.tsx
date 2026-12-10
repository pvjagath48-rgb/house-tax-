import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';

interface BaseCardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}

function CardSurface({ children, className, interactive = false }: BaseCardProps) {
  const reducedMotion = useReducedMotion();

  if (!interactive || reducedMotion) {
    return (
      <div
        className={cn(
          'rounded-[var(--radius-lg)] border border-[var(--color-border)] transition-colors duration-200',
          interactive && 'hover:border-[var(--color-emerald-border)]',
          className,
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'rounded-[var(--radius-lg)] border border-[var(--color-border)] transition-colors duration-200 hover:border-[var(--color-emerald-border)]',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

export function GlassCard({ children, className, interactive }: BaseCardProps) {
  return (
    <CardSurface
      interactive={interactive}
      className={cn(
        'bg-[var(--color-surface-glass)] p-6 shadow-[var(--shadow-card)] backdrop-blur-md',
        className,
      )}
    >
      {children}
    </CardSurface>
  );
}

export function PremiumCard({ children, className, interactive = true }: BaseCardProps) {
  return (
    <CardSurface
      interactive={interactive}
      className={cn('bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)]', className)}
    >
      {children}
    </CardSurface>
  );
}

export interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
  icon?: ReactNode;
  trend?: {
    text: string;
    tone?: 'positive' | 'warning' | 'neutral';
  };
  className?: string;
}

const TREND_TONES = {
  positive: 'text-[var(--color-success)] bg-[var(--color-success-bg)]',
  warning: 'text-[var(--color-warning)] bg-[var(--color-warning-bg)]',
  neutral: 'text-[var(--color-text-secondary)] bg-white/5',
} as const;

export function StatCard({ label, value, helper, icon, trend, className }: StatCardProps) {
  return (
    <PremiumCard className={cn('flex flex-col justify-between gap-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <span className="type-caption font-medium text-[var(--color-text-secondary)] uppercase">
          {label}
        </span>
        {icon && (
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-emerald-primary)]">
            {icon}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="type-h2 font-display text-[var(--color-text-primary)]">{value}</span>
        {trend && (
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-xs font-medium',
              TREND_TONES[trend.tone ?? 'neutral'],
            )}
          >
            {trend.text}
          </span>
        )}
      </div>

      {helper && <p className="type-body-sm text-[var(--color-text-muted)]">{helper}</p>}
    </PremiumCard>
  );
}

export interface FeatureCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  eyebrow?: string;
  className?: string;
}

export function FeatureCard({ title, description, icon, eyebrow, className }: FeatureCardProps) {
  return (
    <PremiumCard className={cn('flex flex-col gap-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
          {icon}
        </span>
        {eyebrow && (
          <span className="type-caption text-[var(--color-text-muted)] uppercase">{eyebrow}</span>
        )}
      </div>
      <div>
        <h3 className="type-h4 text-[var(--color-text-primary)]">{title}</h3>
        <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">{description}</p>
      </div>
    </PremiumCard>
  );
}
