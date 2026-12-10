import { Building, Shield } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';

const CITIZEN_BENEFITS = [
  'Access property information.',
  'View tax assessments.',
  'Track outstanding dues.',
  'Make online payments.',
  'Download receipts.',
  'Receive notifications.',
] as const;

const ADMIN_BENEFITS = [
  'Manage property records.',
  'Verify property submissions.',
  'Generate assessments.',
  'Monitor collections.',
  'Track outstanding dues.',
  'Export reports.',
] as const;

export function AudienceSection() {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = revealOnScroll(sectionRef.current.querySelectorAll('.audience-reveal'), {
      trigger: sectionRef.current,
      stagger: 0.12,
    });
    return () => ctx?.revert();
  }, []);

  return (
    <Section className="border-t border-[var(--color-border)]">
      <PageContainer>
        <div ref={sectionRef} className="space-y-12">
          <div>
            <p className="audience-reveal type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              06 / BUILT FOR EVERYONE
            </p>
            <h2 className="audience-reveal type-h1 mt-3 text-[var(--color-text-primary)]">
              Designed for Citizens &amp; Administrators.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Citizens Panel */}
            <div className="audience-reveal rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-8 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-5">
                <div>
                  <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
                    CITIZENS
                  </span>
                  <h3 className="type-h3 mt-1 text-[var(--color-text-primary)]">
                    Self-Service Property Portal
                  </h3>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
                  <Building className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <ul className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {CITIZEN_BENEFITS.map((item) => (
                  <li
                    key={item}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-3 text-sm text-[var(--color-text-primary)]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Administrators Panel */}
            <div className="audience-reveal rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-8 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-5">
                <div>
                  <span className="type-caption font-semibold text-[var(--color-text-secondary)] uppercase">
                    ADMINISTRATORS
                  </span>
                  <h3 className="type-h3 mt-1 text-[var(--color-text-primary)]">
                    Municipal Operations Suite
                  </h3>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text-primary)]">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <ol className="mt-6 space-y-3">
                {ADMIN_BENEFITS.map((item, idx) => (
                  <li
                    key={item}
                    className="flex items-center gap-3.5 border-b border-[var(--color-border)] pb-3 text-sm text-[var(--color-text-secondary)] last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-xs text-[var(--color-emerald-primary)]">
                      0{idx + 1}
                    </span>
                    <span className="text-[var(--color-text-primary)]">{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </PageContainer>
    </Section>
  );
}
