import { useEffect, useRef } from 'react';
import { revealImageFrame, revealMaskedText, revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';

export function VisionSection() {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = revealOnScroll(sectionRef.current.querySelectorAll('.vision-reveal'), {
      trigger: sectionRef.current,
      stagger: 0.12,
    });
    const maskCtx = revealMaskedText(sectionRef.current.querySelectorAll('.vision-mask'), {
      trigger: sectionRef.current,
      stagger: 0.1,
    });
    const imageCtx = revealImageFrame(sectionRef.current.querySelectorAll('.vision-frame'), {
      trigger: sectionRef.current,
    });
    return () => {
      ctx?.revert();
      maskCtx?.revert();
      imageCtx?.revert();
    };
  }, []);

  return (
    <Section id="about" surface="secondary" className="border-t border-[var(--color-border)]">
      <PageContainer>
        <div
          ref={sectionRef}
          className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16"
        >
          <div className="space-y-6 lg:col-span-6">
            <p className="vision-reveal type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              01 / THE VISION
            </p>
            <h2 className="type-h1 text-[var(--color-text-primary)]">
              <span className="text-mask">
                <span className="vision-mask text-mask-inner">
                  A BETTER WAY TO MANAGE WHAT MATTERS.
                </span>
              </span>
            </h2>
            <p className="vision-reveal type-body-lg text-[var(--color-text-secondary)]">
              Property taxation should be simple, transparent and accessible. NIVARA brings property
              information, tax assessments and digital payments together through one connected
              platform.
            </p>
            <div className="vision-reveal grid grid-cols-2 gap-6 border-t border-[var(--color-border)] pt-6">
              <div>
                <p className="type-h4 text-[var(--color-text-primary)]">Clarity First</p>
                <p className="type-body-sm mt-1 text-[var(--color-text-muted)]">
                  Rule-backed assessments with clear component breakdowns.
                </p>
              </div>
              <div>
                <p className="type-h4 text-[var(--color-text-primary)]">Unified Records</p>
                <p className="type-body-sm mt-1 text-[var(--color-text-muted)]">
                  Verified ownership files, payments, and receipts in one place.
                </p>
              </div>
            </div>
          </div>

          <div className="vision-frame lg:col-span-6">
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] shadow-[var(--shadow-elevated)]">
              <img
                src="/images/vision-architecture.svg"
                alt="Upward geometric perspective of dark glass and anodized steel civic architecture"
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </PageContainer>
    </Section>
  );
}
