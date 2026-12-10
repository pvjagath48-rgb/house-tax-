import { Check, Minus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';

const TRADITIONAL_ITEMS = [
  'Manual records.',
  'Physical paperwork.',
  'Limited accessibility.',
  'Manual tracking.',
  'Difficult reporting.',
] as const;

const DIGITAL_ITEMS = [
  'Centralized records.',
  'Digital documentation.',
  'Online access.',
  'Transparent payment history.',
  'Organized reporting.',
] as const;

export function TransformationSection() {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = revealOnScroll(sectionRef.current.querySelectorAll('.change-reveal'), {
      trigger: sectionRef.current,
      stagger: 0.12,
    });
    return () => ctx?.revert();
  }, []);

  return (
    <Section surface="secondary" className="border-t border-[var(--color-border)]">
      <PageContainer>
        <div ref={sectionRef} className="space-y-12">
          <div className="max-w-3xl">
            <p className="change-reveal type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              05 / THE CHANGE
            </p>
            <h2 className="change-reveal type-h1 mt-3 text-[var(--color-text-primary)]">
              FROM PAPERWORK TO POSSIBILITY.
            </h2>
            <p className="change-reveal type-body-lg mt-4 text-[var(--color-text-secondary)]">
              Structured digital workflows replace fragmented ledgers with clear records for
              citizens and municipal teams alike.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="change-reveal rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-bg-primary)] p-8">
              <span className="type-caption font-semibold tracking-[0.18em] text-[var(--color-text-muted)] uppercase">
                TRADITIONAL PROCESS
              </span>
              <ul className="mt-6 space-y-4">
                {TRADITIONAL_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3.5 text-[var(--color-text-secondary)]"
                  >
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-strong)] text-[var(--color-text-muted)]">
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="type-body-lg">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="change-reveal rounded-[var(--radius-xl)] border border-[var(--color-emerald-border)] bg-[var(--color-surface)] p-8 shadow-[var(--shadow-card)]">
              <span className="type-caption font-semibold tracking-[0.18em] text-[var(--color-emerald-primary)] uppercase">
                DIGITAL PROCESS
              </span>
              <ul className="mt-6 space-y-4">
                {DIGITAL_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3.5 text-[var(--color-text-primary)]"
                  >
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="type-body-lg font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </PageContainer>
    </Section>
  );
}
