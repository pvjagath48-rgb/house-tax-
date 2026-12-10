import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import { OutlineButton } from './Button';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  const safeTotal = Math.max(1, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className={cn('flex flex-wrap items-center justify-between gap-3', className)}
    >
      <span className="type-body-sm text-[var(--color-text-secondary)]">
        Page <strong className="text-[var(--color-text-primary)]">{page}</strong> of{' '}
        <strong className="text-[var(--color-text-primary)]">{safeTotal}</strong>
      </span>
      <div className="flex items-center gap-2">
        <OutlineButton
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        >
          Previous
        </OutlineButton>
        <OutlineButton
          size="sm"
          disabled={page >= safeTotal}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
        >
          Next
        </OutlineButton>
      </div>
    </nav>
  );
}
