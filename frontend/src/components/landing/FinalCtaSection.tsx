import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { revealMaskedText, revealOnScroll } from '../../animations/gsap';
import { PageContainer } from '../layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../ui/Button';

export function FinalCtaSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const maskCtx = revealMaskedText(el.querySelectorAll('.cta-mask'), {
      trigger: el,
      stagger: 0.12,
    });
    const ctx = revealOnScroll(el.querySelectorAll('.cta-reveal'), {
      trigger: el,
      stagger: 0.1,
    });
    return () => {
      maskCtx?.revert();
      ctx?.revert();
    };
  }, []);

  return (
    <section
      id="contact"
      className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-bg-primary)] py-24 sm:py-32"
    >
      <img
        src="/images/cta-architecture.svg"
        alt="Symmetrical illuminated urban civic skyline at night"
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050706] via-[#050706]/72 to-[#050706]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-lime)]/8 blur-[120px]"
      />

      <PageContainer className="relative z-10">
        <div ref={sectionRef} className="mx-auto max-w-5xl text-center">
          <p className="cta-reveal type-caption mb-6 font-semibold tracking-[0.24em] text-[var(--color-emerald-primary)] uppercase">
            07 / DIGITAL GOVERNANCE REDEFINED
          </p>

          <h2 className="type-display text-[var(--color-text-primary)]">
            <span className="text-mask">
              <span className="cta-mask text-mask-inner text-[var(--color-metal-light)]">
                YOUR PROPERTY.
              </span>
            </span>
            <span className="text-mask">
              <span className="cta-mask text-mask-inner">YOUR CITY.</span>
            </span>
            <span className="text-mask">
              <span className="cta-mask text-mask-inner text-[var(--color-lime)]">
                YOUR NIVARA.
              </span>
            </span>
          </h2>

          <p className="cta-reveal type-body-lg mx-auto mt-7 max-w-xl text-[var(--color-text-secondary)]">
            Step into a transparent, architectural, and effortless property tax experience.
          </p>

          <div className="cta-reveal mt-10 flex flex-col justify-center gap-3.5 sm:flex-row">
            <PrimaryButton
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/register')}
            >
              GET STARTED
            </PrimaryButton>
            <OutlineButton size="lg" onClick={() => navigate('/login')}>
              SIGN IN
            </OutlineButton>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
