export interface ScenePlaceholderProps {
  label?: string;
  showStatus?: boolean;
}

/**
 * Lightweight zero-WebGL architectural fallback and loading indicator shown before 3D initializes.
 */
export function ScenePlaceholder({
  label = 'Loading 3D Architecture…',
  showStatus = true,
}: ScenePlaceholderProps) {
  return (
    <div className="cinematic-3d-fallback" aria-hidden="true">
      <div className="cinematic-3d-fallback-core" />
      {showStatus ? (
        <div className="pointer-events-none absolute right-5 bottom-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-[#080D0B]/85 px-3 py-1.5 text-[11px] font-medium tracking-[0.12em] text-[var(--color-text-secondary)] uppercase backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-emerald-primary)]" />
          <span>{label}</span>
        </div>
      ) : null}
    </div>
  );
}
