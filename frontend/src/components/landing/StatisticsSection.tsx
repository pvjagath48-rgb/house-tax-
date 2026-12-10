import { RefreshCw, ServerOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { revealOnScroll } from '../../animations/gsap';
import { useCountUp } from '../../hooks/useCountUp';
import { usePublicStatistics } from '../../hooks/usePublicStatistics';
import { formatCurrency, formatInteger } from '../../utils/formatters';
import { SkeletonLoader } from '../feedback/SkeletonLoader';
import { PageContainer, Section } from '../layout/PageContainer';
import { OutlineButton } from '../ui/Button';

interface MetricTileProps {
  label: string;
  target: number | null;
  formatter: (val: number) => string;
  accent?: boolean;
}

function MetricTile({ label, target, formatter, accent }: MetricTileProps) {
  const animated = useCountUp(target);

  return (
    <div className="stat-reveal flex flex-col justify-between gap-4 border-t border-[var(--color-border)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 first:border-t-0 first:pt-0 lg:first:border-l-0 lg:first:pl-0">
      <span className="type-caption font-semibold tracking-[0.18em] text-[var(--color-text-muted)] uppercase">
        {label}
      </span>
      <span
        className={`type-h1 font-display tracking-tight ${
          accent ? 'text-[var(--color-emerald-primary)]' : 'text-[var(--color-text-primary)]'
        }`}
      >
        {target !== null ? formatter(animated) : '—'}
      </span>
    </div>
  );
}

export function StatisticsSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { data, isLoading, isError, refetch, isFetching } = usePublicStatistics();

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = revealOnScroll(sectionRef.current.querySelectorAll('.stat-reveal'), {
      trigger: sectionRef.current,
      stagger: 0.08,
    });
    return () => ctx?.revert();
  }, [data]);

  return (
    <Section id="platform" className="border-t border-[var(--color-border)]">
      <PageContainer>
        <div ref={sectionRef} className="space-y-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="stat-reveal type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
                02 / THE PLATFORM
              </p>
              <h2 className="stat-reveal type-h2 mt-3 text-[var(--color-text-primary)]">
                Live Municipal Telemetry
              </h2>
            </div>

          </div>

          {isLoading ? (
            <div
              aria-label="Loading platform statistics"
              className="grid grid-cols-1 gap-8 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:grid-cols-2 lg:grid-cols-4"
            >
              {[
                'Registered Properties',
                'Total Assessments',
                'Taxes Collected',
                'Outstanding Dues',
              ].map((label) => (
                <div key={label} className="space-y-4">
                  <span className="type-caption block text-[var(--color-text-muted)] uppercase">
                    {label}
                  </span>
                  <SkeletonLoader className="h-9 w-32" />
                </div>
              ))}
            </div>
          ) : isError || !data ? (
            <div
              role="status"
              className="flex flex-col items-start justify-between gap-6 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
                  <ServerOff className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="type-h4 text-[var(--color-text-primary)]">
                    Live Platform Statistics Unavailable
                  </h3>
                  <p className="type-body-sm mt-1 max-w-xl text-[var(--color-text-secondary)]">
                    The public statistics service (<code>GET /api/public/statistics</code>) is
                    currently offline or awaiting database integration. NIVARA never displays
                    fabricated municipal figures.
                  </p>
                </div>
              </div>
              <OutlineButton
                size="sm"
                loading={isFetching}
                leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void refetch()}
              >
                Retry Connection
              </OutlineButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:grid-cols-2 lg:grid-cols-4">
              <MetricTile
                label="Registered Properties"
                target={data.data.registeredProperties}
                formatter={formatInteger}
              />
              <MetricTile
                label="Total Assessments"
                target={data.data.totalAssessments}
                formatter={formatInteger}
              />
              <MetricTile
                label="Taxes Collected"
                target={data.data.taxesCollected}
                formatter={(val) => formatCurrency(val, data.data.currency)}
                accent
              />
              <MetricTile
                label="Outstanding Dues"
                target={data.data.outstandingDues}
                formatter={(val) => formatCurrency(val, data.data.currency)}
              />
            </div>
          )}
        </div>
      </PageContainer>
    </Section>
  );
}
