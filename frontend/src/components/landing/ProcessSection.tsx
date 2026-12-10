import { useEffect, useRef } from 'react';
import { animateProgressLine, revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';

const PROCESS_STEPS = [
  { step: '01', title: 'REGISTER', description: 'Create your citizen account.' },
  { step: '02', title: 'ADD PROPERTY', description: 'Submit your property information.' },
  { step: '03', title: 'VIEW ASSESSMENT', description: 'Understand your applicable property tax.' },
  {
    step: '04',
    title: 'MAKE PAYMENT',
    description: 'Complete payment through the available payment gateway.',
  },
  { step: '05', title: 'GET RECEIPT', description: 'Download your digital payment receipt.' },
] as const;

export function ProcessSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackLineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const cardsCtx = revealOnScroll(sectionRef.current.querySelectorAll('.process-step-card'), {
      trigger: sectionRef.current,
      stagger: 0.1,
    });
    const lineCtx = animateProgressLine(trackLineRef.current, sectionRef.current);

    return () => {
      cardsCtx?.revert();
      lineCtx?.revert();
    };
  }, []);

  return (
    <Section id="how-it-works" className="border-t border-[var(--color-border)]">
      <PageContainer>
        <div ref={sectionRef} className="space-y-14">
          <div className="max-w-3xl">
            <p className="type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              04 / THE PROCESS
            </p>
            <h2 className="type-h1 mt-3 text-[var(--color-text-primary)]">
              FIVE STEPS. ONE SIMPLE EXPERIENCE.
            </h2>
          </div>

          <div className="relative">
            {/* Horizontal track line on desktop */}
            <div
              aria-hidden="true"
              className="absolute top-6 right-10 left-10 hidden h-px bg-[var(--color-border)] lg:block"
            >
              <div
                ref={trackLineRef}
                className="h-full w-full bg-gradient-to-r from-[var(--color-emerald-primary)] to-[var(--color-emerald-secondary)]"
              />
            </div>

            {/* Vertical track line on mobile/tablet */}
            <div
              aria-hidden="true"
              className="absolute top-6 bottom-6 left-6 w-px bg-[var(--color-border)] lg:hidden"
            />

            <ol className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:gap-6">
              {PROCESS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="process-step-card relative flex items-start gap-5 pl-0 lg:flex-col lg:gap-6"
                >
                  <span className="relative z-10 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-bg-secondary)] font-mono text-sm font-bold text-[var(--color-emerald-primary)] shadow-[var(--shadow-card)]">
                    {item.step}
                  </span>

                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:w-full">
                    <h3 className="type-h4 tracking-wide text-[var(--color-text-primary)]">
                      {item.title}
                    </h3>
                    <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </PageContainer>
    </Section>
  );
}
