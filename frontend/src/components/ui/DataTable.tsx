import { ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { EmptyState } from '../feedback/EmptyState';
import { SkeletonLoader } from '../feedback/SkeletonLoader';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  data: ReadonlyArray<T>;
  getRowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  loading = false,
  emptyTitle = 'No records available',
  emptyDescription = 'Matching items will appear here once available.',
  sortKey,
  sortDirection,
  onSort,
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <SkeletonLoader lines={5} />
      </div>
    );
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
        className,
      )}
    >
      <table className="w-full min-w-[600px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
            {columns.map((column) => {
              const isSorted = sortKey === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                  className={cn(
                    'type-caption px-4 py-3.5 font-semibold text-[var(--color-text-secondary)] uppercase',
                    column.align === 'right' && 'text-right',
                  )}
                >
                  {column.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(column.key)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-[var(--color-text-primary)]',
                        isSorted && 'text-[var(--color-emerald-primary)]',
                      )}
                    >
                      {column.header}
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {data.map((row) => (
            <tr key={getRowKey(row)} className="transition-colors hover:bg-white/[0.025]">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'type-body-sm px-4 py-3.5 text-[var(--color-text-primary)]',
                    column.align === 'right' && 'text-right',
                  )}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
