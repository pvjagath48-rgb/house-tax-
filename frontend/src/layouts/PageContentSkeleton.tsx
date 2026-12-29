export function PageContentSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-8 w-56 animate-pulse rounded bg-[var(--color-surface-elevated)]" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[var(--color-surface-elevated)]" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-32 animate-pulse rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]"
          />
        ))}
      </div>
    </div>
  );
}
