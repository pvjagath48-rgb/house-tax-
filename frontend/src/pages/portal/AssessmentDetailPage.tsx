import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { StatusBadge } from '../../components/portal/StatusBadge';
import { OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { assessmentService } from '../../services/assessment.service';
import { formatCurrency } from '../../utils/formatters';

export function AssessmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const detailQuery = useQuery({
    queryKey: ['citizen-assessment', id],
    queryFn: ({ signal }) => assessmentService.getById(id, signal),
    enabled: Boolean(id),
  });

  const assessment = detailQuery.data?.assessment;
  const items = detailQuery.data?.items ?? [];
  const ruleSnap = (assessment?.rule_snapshot ?? {}) as Record<string, unknown>;
  const calcInputs = (assessment?.calculation_inputs ?? {}) as Record<string, unknown>;

  return (
    <CitizenLayout
      breadcrumbs={[
        { label: 'Citizen Portal', to: '/dashboard' },
        { label: 'Tax Assessments', to: '/assessments' },
        { label: assessment?.assessment_number ?? 'Breakdown' },
      ]}
    >
      <div className="space-y-6">
        <OutlineButton
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate('/assessments')}
        >
          Back to Assessments
        </OutlineButton>

        {detailQuery.isLoading ? (
          <PremiumCard interactive={false}>
            <SkeletonLoader lines={5} />
          </PremiumCard>
        ) : detailQuery.isError || !assessment ? (
          <ErrorState
            title="Assessment Unavailable"
            description={
              detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : 'Could not retrieve this tax assessment breakdown.'
            }
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            <PremiumCard interactive={false} className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs font-semibold text-[var(--color-emerald-primary)]">
                    {assessment.assessment_number} · FY {assessment.financial_year}
                  </span>
                  <h1 className="type-h2 mt-1 text-[var(--color-text-primary)]">
                    Tax Calculation Breakdown
                  </h1>
                  <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                    Calculated server-side using rule{' '}
                    <strong>{String(ruleSnap.rule_name ?? 'Configured Rule')}</strong> (v
                    {assessment.rule_version}, method:{' '}
                    <code>{String(ruleSnap.calculation_method ?? 'configured')}</code>).
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={assessment.status} />
                  {Number(assessment.outstanding_amount) > 0 &&
                    assessment.status !== 'cancelled' && (
                      <PrimaryButton
                        size="sm"
                        leftIcon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => navigate(`/payments?assessmentId=${assessment.id}`)}
                      >
                        Pay {formatCurrency(Number(assessment.outstanding_amount))}
                      </PrimaryButton>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Assessed Value</span>
                  <p className="mt-1 font-semibold text-[var(--color-text-primary)]">
                    {formatCurrency(Number(assessment.taxable_value))}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Base Tax</span>
                  <p className="mt-1 font-semibold text-[var(--color-text-primary)]">
                    {formatCurrency(Number(assessment.base_tax))}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Discount</span>
                  <p className="mt-1 font-semibold text-[var(--color-emerald-primary)]">
                    -{formatCurrency(Number(assessment.rebate_amount))}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Penalty</span>
                  <p className="mt-1 font-semibold text-[var(--color-warning)]">
                    +{formatCurrency(Number(assessment.penalty_amount))}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Paid</span>
                  <p className="mt-1 font-semibold text-[var(--color-text-primary)]">
                    {formatCurrency(Number(assessment.amount_paid))}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-muted)]">Outstanding</span>
                  <p className="mt-1 font-bold text-[var(--color-emerald-primary)]">
                    {formatCurrency(Number(assessment.outstanding_amount))}
                  </p>
                </div>
              </div>
            </PremiumCard>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <PremiumCard interactive={false} className="space-y-4 lg:col-span-7">
                <h2 className="type-h4 text-[var(--color-text-primary)]">Itemized Components</h2>
                <ul className="divide-y divide-[var(--color-border)]">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-[var(--color-text-primary)]">{item.label}</p>
                        <p className="text-xs text-[var(--color-text-muted)] uppercase">
                          {item.item_type} · {item.item_code}
                        </p>
                      </div>
                      <span
                        className={
                          item.item_type === 'rebate'
                            ? 'font-semibold text-[var(--color-emerald-primary)]'
                            : item.item_type === 'penalty'
                              ? 'font-semibold text-[var(--color-warning)]'
                              : 'font-semibold text-[var(--color-text-primary)]'
                        }
                      >
                        {item.item_type === 'rebate' ? '-' : ''}
                        {formatCurrency(Number(item.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              </PremiumCard>

              <PremiumCard interactive={false} className="space-y-4 lg:col-span-5">
                <h2 className="type-h4 text-[var(--color-text-primary)]">
                  Stored Calculation Inputs
                </h2>
                <dl className="space-y-2.5 text-sm">
                  {Object.entries(calcInputs).map(([key, val]) => (
                    <div
                      key={key}
                      className="flex justify-between gap-4 border-b border-[var(--color-border)] pb-2"
                    >
                      <dt className="text-[var(--color-text-muted)]">{key}</dt>
                      <dd className="font-mono text-[var(--color-text-primary)]">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </PremiumCard>
            </div>
          </>
        )}
      </div>
    </CitizenLayout>
  );
}
