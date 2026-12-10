import { cn } from '../../utils/cn';

export interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  markOnly?: boolean;
  withTagline?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: { icon: 'h-7 w-7', title: 'text-base', sub: 'text-[10px]' },
  md: { icon: 'h-9 w-9', title: 'text-xl', sub: 'text-[11px]' },
  lg: { icon: 'h-12 w-12', title: 'text-2xl', sub: 'text-xs' },
} as const;

export function BrandMark({
  size = 'md',
  markOnly = false,
  withTagline = false,
  className,
}: BrandMarkProps) {
  const styles = SIZE_STYLES[size];

  return (
    <span className={cn('inline-flex items-center gap-3 select-none', className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(styles.icon, 'shrink-0')}
      >
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="14"
          fill="var(--color-surface)"
          stroke="var(--color-emerald-border)"
          strokeWidth="2"
        />
        <path
          d="M16 46V24L32 14L48 24V46"
          stroke="var(--color-text-primary)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 46V30L32 25L40 30V46"
          stroke="var(--color-emerald-primary)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 46H52"
          stroke="var(--color-emerald-secondary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      {!markOnly && (
        <span className="flex flex-col text-left leading-none">
          <span
            className={cn(
              styles.title,
              'font-display font-extrabold tracking-[0.16em] text-[var(--color-text-primary)]',
            )}
          >
            NIVARA
          </span>
          {withTagline && (
            <span
              className={cn(
                styles.sub,
                'mt-1 font-medium tracking-[0.08em] text-[var(--color-text-secondary)] uppercase',
              )}
            >
              Digital Governance
            </span>
          )}
        </span>
      )}
    </span>
  );
}
