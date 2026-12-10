import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { revealOnScroll } from '../../animations/gsap';
import { PageContainer } from '../layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../ui/Button';

export function FinalCtaSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sectionRef.current) return;
    const ctx = revealOnScroll(sectionRef.current.querySelectorAll('.cta-reveal'), {
      trigger: sectionRef.current,
      stagger: 0.1,
    });
    return () => ctx?.revert();
  }, []);

  return (
    <section
      id="contact"
      className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-bg-primary)] py-20 sm:py-28"
    >
      <img
        src="/images/cta-architecture.svg"
        alt="Symmetrical illuminated urban civic skyline at night"
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050706] via-[#050706]/75 to-[#050706]"
      />

      <PageContainer className="relative z-10">
        <div ref={sectionRef} className="mx-auto max-w-4xl text-center">
          <h2 className="cta-reveal type-display text-[var(--color-text-primary)]">
            <span className="block">A SMARTER WAY</span>
            <span className="block text-[var(--color-emerald-primary)]">TO MANAGE EVERY PROPERTY.</span>
          </h2>

          <p className="cta-reveal type-body-lg mx-auto mt-6 max-w-xl text-[var(--color-text-secondary)]">
            Step into a more transparent and convenient property tax experience.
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
