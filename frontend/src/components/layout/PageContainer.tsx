import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface PageContainerProps {
  children: ReactNode;
  narrow?: boolean;
  className?: string;
}

export function PageContainer({ children, narrow = false, className }: PageContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 sm:px-6 lg:px-8',
        narrow ? 'max-w-[var(--container-narrow)]' : 'max-w-[var(--container-max)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface SectionProps {
  id?: string;
  children: ReactNode;
  surface?: 'primary' | 'secondary';
  className?: string;
}

export function Section({ id, children, surface = 'primary', className }: SectionProps) {
  return (
    <section
      id={id}
      className={cn(
        'w-full py-16 sm:py-20 lg:py-24',
        surface === 'secondary' ? 'bg-[var(--color-bg-secondary)]' : 'bg-[var(--color-bg-primary)]',
        className,
      )}
    >
      {children}
    </section>
  );
}
