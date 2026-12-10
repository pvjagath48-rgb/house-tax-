import { cn } from '../../utils/cn';

export interface SkeletonLoaderProps {
  className?: string;
  lines?: number;
}

export function SkeletonLoader({ className, lines = 1 }: SkeletonLoaderProps) {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={cn(
            'h-4 animate-pulse rounded-[var(--radius-sm)] bg-white/[0.07]',
            lines > 1 && idx === lines - 1 && 'w-3/4',
            className,
          )}
        />
      ))}
    </div>
  );
}
