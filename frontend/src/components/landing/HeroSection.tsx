import { ArrowRight, ChevronDown } from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { createCinematicHeroTimeline } from '../../animations/gsap';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { scrollToSectionById } from '../../utils/formatters';

const ArchitecturalScene = lazy(() => import('./ArchitecturalScene').then((module) => ({
  default: module.ArchitecturalScene,
})));
import { PageContainer } from '../layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../ui/Button';

export function HeroSection() {
  const heroRef = useRef<HTMLElement>(null);
  const architectureRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const ctx = createCinematicHeroTimeline(heroRef.current);
    return () => ctx?.revert();
  }, []);

  const handleArchitectureMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (reducedMotion || !architectureRef.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    architectureRef.current.style.setProperty('--scene-x', `${x * -7}deg`);
    architectureRef.current.style.setProperty('--scene-y', `${y * 5}deg`);
  };

  const resetArchitecture = () => {
    architectureRef.current?.style.setProperty('--scene-x', '0deg');
    architectureRef.current?.style.setProperty('--scene-y', '0deg');
  };

  return (
    <section
      id="home"
      ref={heroRef}
      data-cursor="reveal"
      data-cursor-label="EXPLORE"
      onPointerMove={handleArchitectureMove}
      onPointerLeave={resetArchitecture}
      className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[var(--color-bg-primary)] pt-[5.5rem] pb-8 sm:pt-[6.5rem] sm:pb-10"
    >
      {/* Background Architectural Layer */}
      <div className="hero-bg-layer pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 nivara-grid-bg opacity-35" />
        <div className="absolute inset-0 nivara-contour-bg opacity-80" />
        <div ref={architectureRef} className="hero-architecture" aria-hidden="true">
          <Suspense fallback={<div className="cinematic-3d-fallback" />}>
            <ArchitecturalScene mode="hero" />
          </Suspense>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_18%_52%,rgba(5,7,6,0.88)_0%,rgba(5,7,6,0.48)_38%,transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#050706] via-transparent to-[#050706]/55"
        />
      </div>

      {/* Top Subtle Brand Identification */}
      <PageContainer className="relative z-10">
        <div className="hero-brand-line inline-flex items-center gap-2.5 border-l-2 border-[var(--color-emerald-primary)] pl-3">
          <span className="type-caption font-semibold tracking-[0.2em] text-[var(--color-text-secondary)] uppercase">
            NIVARA · Municipal Property Governance
          </span>
        </div>
      </PageContainer>

      {/* Center-Left Editorial Hero Composition */}
      <PageContainer className="relative z-10 my-auto py-10 sm:py-14">
        <div className="max-w-4xl">
          <p className="hero-eyebrow type-caption font-semibold tracking-[0.22em] text-[var(--color-emerald-primary)] uppercase">
            THE NEXT GENERATION OF DIGITAL GOVERNANCE
          </p>

          <h1 className="type-display mt-5 text-[var(--color-text-primary)]">
            <span className="text-mask">
              <span className="hero-title-line text-mask-inner text-[var(--color-metal-light)]">
                NIVARA
              </span>
            </span>
            <span className="text-mask">
              <span className="hero-title-line text-mask-inner">YOUR PROPERTY.</span>
            </span>
            <span className="text-mask">
              <span className="hero-title-line text-mask-inner text-[var(--color-lime)]">
                YOUR WORLD.
              </span>
            </span>
          </h1>

          <p className="hero-subtitle type-body-lg mt-6 max-w-2xl text-[var(--color-text-secondary)]">
            Experience a smarter way to manage your property.
          </p>

          <div className="hero-actions mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <PrimaryButton
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              onClick={() => scrollToSectionById('services', reducedMotion)}
            >
              EXPLORE NIVARA
            </PrimaryButton>
            <OutlineButton size="lg" onClick={() => navigate('/login')}>
              CITIZEN PORTAL
            </OutlineButton>
          </div>
        </div>
      </PageContainer>

      {/* Bottom Scroll Indicator */}
      <PageContainer className="relative z-10">
        <button
          type="button"
          onClick={() => scrollToSectionById('about', reducedMotion)}
          aria-label="Scroll to The Vision section"
          className="hero-scroll-cue group inline-flex cursor-pointer items-center gap-3 text-left text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-emerald-primary)]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border-strong)] transition-colors group-hover:border-[var(--color-emerald-primary)]">
            <ChevronDown
              className={`h-4 w-4 ${reducedMotion ? '' : 'animate-bounce'}`}
              aria-hidden="true"
            />
          </span>
          <span className="type-caption tracking-[0.18em] uppercase">Scroll to explore</span>
        </button>
      </PageContainer>
    </section>
  );
}
