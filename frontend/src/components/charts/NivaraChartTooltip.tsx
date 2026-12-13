export interface TooltipPayloadItem {
  name?: string | number;
  value?: string | number | Array<string | number>;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export interface NivaraChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: TooltipPayloadItem[];
  nameFormatter?: (name: string, item: TooltipPayloadItem) => string;
  valueFormatter?: (value: number, name: string, item: TooltipPayloadItem) => string;
  labelFormatter?: (label: string) => string;
  hideLabel?: boolean;
}

/**
 * Shared high-contrast Recharts tooltip renderer for dark luxury NIVARA charts.
 */
export function NivaraChartTooltip({
  active,
  label,
  payload,
  nameFormatter,
  valueFormatter,
  labelFormatter,
  hideLabel = false,
}: NivaraChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const rawLabel = label !== undefined && label !== null && String(label).trim() !== ''
    ? String(label)
    : undefined;
  const formattedLabel = rawLabel ? (labelFormatter ? labelFormatter(rawLabel) : rawLabel) : undefined;

  return (
    <div
      className="min-w-[164px] rounded-xl border border-[#00E58A]/35 bg-[#0A100E]/95 px-3.5 py-2.5 text-xs text-[#F5F7F5] shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-md"
      role="status"
    >
      {!hideLabel && formattedLabel ? (
        <p className="mb-1.5 border-b border-white/10 pb-1 font-semibold tracking-wide text-[#9FFFA3]">
          {formattedLabel}
        </p>
      ) : null}
      <div className="space-y-1.5">
        {payload.map((entry, index) => {
          const baseName = String(
            entry.name ??
              (typeof entry.payload?.label === 'string' ? entry.payload.label : undefined) ??
              entry.dataKey ??
              'Value',
          );
          const displayName = nameFormatter ? nameFormatter(baseName, entry) : baseName;
          const numericVal = typeof entry.value === 'number' ? entry.value : Number(entry.value ?? 0);
          const displayValue =
            valueFormatter && Number.isFinite(numericVal)
              ? valueFormatter(numericVal, displayName, entry)
              : typeof entry.value === 'number'
                ? new Intl.NumberFormat('en-IN').format(entry.value)
                : String(entry.value ?? '—');
          const swatchColor =
            entry.color ??
            (typeof entry.payload?.fill === 'string' ? entry.payload.fill : undefined) ??
            (typeof entry.payload?.color === 'string' ? entry.payload.color : '#00E58A');

          return (
            <div
              key={`${String(entry.dataKey ?? displayName)}-${index}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-2 whitespace-nowrap text-[#D4DDD8]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
                  style={{ backgroundColor: swatchColor }}
                  aria-hidden="true"
                />
                <span>{displayName}</span>
              </span>
              <span className="font-mono font-semibold whitespace-nowrap text-white">
                {displayValue}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
