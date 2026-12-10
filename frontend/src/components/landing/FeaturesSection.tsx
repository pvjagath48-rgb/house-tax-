import { motion } from 'framer-motion';
import { BarChart3, Building2, Calculator, History, Receipt, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';
import { PageContainer, Section } from '../layout/PageContainer';

interface FeatureSpec {
  code: string;
  title: string;
  description: string;
  icon: ReactNode;
  span: string;
  featured?: boolean;
}

const FEATURES: readonly FeatureSpec[] = [
  {
    code: '01',
    title: 'Digital Property Management',
    description: 'Manage property information and ownership records through one platform.',
    icon: <Building2 className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-7',
    featured: true,
  },
  {
    code: '02',
    title: 'Smart Tax Assessment',
    description: 'View tax assessments with transparent calculation breakdowns.',
    icon: <Calculator className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-5',
  },
  {
    code: '03',
    title: 'Secure Digital Payments',
    description: 'Pay outstanding property taxes through a secure payment gateway.',
    icon: <ShieldCheck className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-4',
  },
  {
    code: '04',
    title: 'Instant Digital Receipts',
    description: 'Access downloadable receipts and verified payment records.',
    icon: <Receipt className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-8',
    featured: true,
  },
  {
    code: '05',
    title: 'Transparent Tax History',
    description: 'Track previous assessments and payment history.',
    icon: <History className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-6',
  },
  {
    code: '06',
    title: 'Municipal Analytics',
    description: 'Provide administrators with collection reports and ward-wise insights.',
    icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    span: 'lg:col-span-6',
  },
];

export function FeaturesSection() {
  const reducedMotion = useReducedMotion();

  return (
    <Section id="services" surface="secondary" className="border-t border-[var(--color-border)]">
      <PageContainer className="space-y-12">
        <div className="max-w-3xl">
          <p className="type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
            03 / WHAT WE OFFER
          </p>
          <h2 className="type-h1 mt-3 text-[var(--color-text-primary)]">EVERYTHING. CONNECTED.</h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {FEATURES.map((feature) => (
            <motion.article
              key={feature.code}
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              whileHover={reducedMotion ? undefined : { y: -3 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'cinematic-magnetic group relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] p-7 transition-colors duration-300 hover:border-[var(--color-emerald-border)] sm:p-8',
                feature.featured
                  ? 'bg-gradient-to-br from-[var(--color-surface-elevated)] to-[var(--color-surface)]'
                  : 'bg-[var(--color-surface)]',
                feature.span,
              )}
            >
              {feature.featured && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-[var(--color-emerald-primary)]/10 blur-[60px] transition-opacity duration-300 group-hover:opacity-100"
                />
              )}

              <div className="relative z-10 flex h-full flex-col justify-between gap-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
                    {feature.icon}
                  </span>
                  <span className="font-mono text-xs tracking-widest text-[var(--color-text-muted)]">
                    FEATURE {feature.code}
                  </span>
                </div>

                <div>
                  <h3 className="type-h3 text-[var(--color-text-primary)]">{feature.title}</h3>
                  <p className="type-body mt-2.5 max-w-xl text-[var(--color-text-secondary)]">
                    {feature.description}
                  </p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </PageContainer>
    </Section>
  );
}
