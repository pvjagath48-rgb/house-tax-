import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { PropertyType } from '../../types/portal';
import { formatInteger } from '../../utils/formatters';
import { NivaraChartTooltip } from './NivaraChartTooltip';

export interface PropertyDistributionItem {
  propertyType: PropertyType | string;
  count: number;
}

interface PropertyDistributionChartProps {
  items: PropertyDistributionItem[];
  total?: number;
  ariaLabel?: string;
}

const PROPERTY_TYPE_META: Record<string, { label: string; color: string }> = {
  residential: { label: 'Residential', color: '#00E58A' },
  commercial: { label: 'Commercial', color: '#65A8FF' },
  mixed_use: { label: 'Mixed Use', color: '#A3E635' },
  industrial: { label: 'Industrial', color: '#F5B942' },
  vacant_land: { label: 'Vacant Land', color: '#94A3B8' },
};

const FALLBACK_COLORS = ['#00E58A', '#65A8FF', '#A3E635', '#F5B942', '#94A3B8'];

function formatPropertyTypeLabel(propertyType: string): string {
  const known = PROPERTY_TYPE_META[propertyType];
  if (known) return known.label;
  return propertyType
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Clear donut visualization plus accessible high-contrast breakdown list for property categories.
 */
export function PropertyDistributionChart({
  items,
  total,
  ariaLabel = 'Property distribution chart',
}: PropertyDistributionChartProps) {
  const sumCount = items.reduce((acc, item) => acc + item.count, 0);
  const totalCount = total !== undefined && total > 0 ? total : sumCount;

  const normalized = items.map((item, idx) => {
    const meta = PROPERTY_TYPE_META[item.propertyType];
    const label = meta?.label ?? formatPropertyTypeLabel(item.propertyType);
    const color = meta?.color ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
    const percentage = totalCount > 0 ? Math.round((item.count / totalCount) * 1000) / 10 : 0;
    return {
      ...item,
      label,
      color,
      percentage,
    };
  });

  return (
    <div
      className="grid grid-cols-1 items-center gap-4 md:grid-cols-[192px_minmax(0,1fr)]"
      aria-label={ariaLabel}
    >
      <div className="relative mx-auto h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={normalized}
              dataKey="count"
              nameKey="label"
              innerRadius={52}
              outerRadius={76}
              paddingAngle={3}
              stroke="rgba(5, 7, 6, 0.9)"
              strokeWidth={2}
            >
              {normalized.map((entry) => (
                <Cell key={entry.propertyType} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 30, outline: 'none' }}
              content={
                <NivaraChartTooltip
                  hideLabel
                  valueFormatter={(val, _name, item) => {
                    const pct =
                      typeof item.payload?.percentage === 'number'
                        ? item.payload.percentage.toFixed(1)
                        : totalCount > 0
                          ? ((val / totalCount) * 100).toFixed(1)
                          : '0.0';
                    const unit = val === 1 ? 'property' : 'properties';
                    return `${formatInteger(val)} ${unit} (${pct}%)`;
                  }}
                />
              }
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold tracking-[0.14em] text-[#929B96] uppercase">
            Total
          </span>
          <span className="font-mono text-base font-bold text-[#F5F7F5]">
            {formatInteger(totalCount)} {totalCount === 1 ? 'prop' : 'props'}
          </span>
        </div>
      </div>

      <ul className="min-w-0 space-y-2.5" aria-label="Property distribution details">
        {normalized.map((entry) => (
          <li
            key={entry.propertyType}
            className="rounded-xl border border-white/10 bg-[#0D1411]/85 px-3 py-2.5 transition-colors hover:border-[#00E58A]/35"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/15"
                  style={{ backgroundColor: entry.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-sm font-semibold text-[#F5F7F5]">{entry.label}</span>
              </div>
              <div className="flex shrink-0 items-baseline gap-1.5 font-mono whitespace-nowrap">
                <span className="text-xs font-semibold text-white">
                  {formatInteger(entry.count)} {entry.count === 1 ? 'property' : 'properties'}
                </span>
                <span className="text-xs font-medium text-[#9FFFA3]">
                  ({entry.percentage.toFixed(1)}%)
                </span>
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(entry.percentage, entry.count > 0 ? 4 : 0))}%`,
                  backgroundColor: entry.color,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
