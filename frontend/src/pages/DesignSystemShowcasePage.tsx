import { motion } from 'framer-motion';
import { Layers, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { heroEntranceTimeline, revealOnScroll } from '../animations/gsap';
import {
  getMotionProps,
  slideUpVariants,
  staggerContainerVariants,
  staggerItemVariants,
} from '../animations/motion';
import { ArchitecturalFacadeIllustration } from '../assets/ArchitecturalVisuals';
import { BrandMark } from '../components/common/BrandMark';
import type { NavItem } from '../components/layout/MobileNavigation';
import { PageContainer, Section } from '../components/layout/PageContainer';
import { ShowcaseInteractiveSection } from '../components/showcase/ShowcaseInteractiveSection';
import { OutlineButton, PrimaryButton } from '../components/ui/Button';
import { PremiumCard } from '../components/ui/Card';
import { COLOR_PALETTE, TYPOGRAPHY_SCALE } from '../constants/designTokens';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { AdminLayout } from '../layouts/AdminLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { CitizenLayout } from '../layouts/CitizenLayout';
import { PublicLayout } from '../layouts/PublicLayout';

type LayoutPreview = 'public' | 'auth' | 'citizen' | 'admin';

const SHOWCASE_NAV: ReadonlyArray<NavItem> = [
  { label: 'Brand & Tokens', to: '#tokens' },
  { label: 'Typography', to: '#typography' },
  { label: 'Components', to: '#components' },
  { label: 'Animations', to: '#animations' },
  { label: 'Grids', to: '#grid-table' },
];

export function DesignSystemShowcasePage() {
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLDivElement>(null);
  const gsapRevealRef = useRef<HTMLDivElement>(null);
  const [layoutPreview, setLayoutPreview] = useState<LayoutPreview>('public');

  useEffect(() => {
    const heroCtx = heroEntranceTimeline(heroRef.current, ['.gsap-hero-item']);
    const scrollCtx = gsapRevealRef.current
      ? revealOnScroll(gsapRevealRef.current.querySelectorAll('.gsap-reveal-card'), {
          trigger: gsapRevealRef.current,
        })
      : null;

    return () => {
      heroCtx?.revert();
      scrollCtx?.revert();
    };
  }, []);

  if (layoutPreview === 'auth') {
    return (
      <AuthLayout
        title="AuthLayout Foundation"
        subtitle="Split architectural visual shell for login, registration, and reset flows."
        footerNote={
          <OutlineButton onClick={() => setLayoutPreview('public')}>
            Return to Design System Showcase
          </OutlineButton>
        }
      >
        <p className="type-body-sm text-[var(--color-text-secondary)]">
          This temporary view verifies the responsive AuthLayout frame before Phase 7 authentication
          is implemented.
        </p>
      </AuthLayout>
    );
  }

  if (layoutPreview === 'citizen') {
    return (
      <CitizenLayout
        breadcrumbs={[{ label: 'Citizen Portal' }, { label: 'Layout Foundation' }]}
        headerActions={
          <OutlineButton size="sm" onClick={() => setLayoutPreview('public')}>
            Exit Preview
          </OutlineButton>
        }
      >
        <PremiumCard interactive={false}>
          <h1 className="type-h2">CitizenLayout Foundation</h1>
          <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
            Sticky header, collapsible mobile drawer, desktop sidebar, and responsive workspace.
          </p>
        </PremiumCard>
      </CitizenLayout>
    );
  }

  if (layoutPreview === 'admin') {
    return (
      <AdminLayout
        breadcrumbs={[{ label: 'Municipal Admin' }, { label: 'Layout Foundation' }]}
        headerActions={
          <OutlineButton size="sm" onClick={() => setLayoutPreview('public')}>
            Exit Preview
          </OutlineButton>
        }
      >
        <PremiumCard interactive={false}>
          <h1 className="type-h2">AdminLayout Foundation</h1>
          <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
            Dedicated administrative shell ready for Phase 11 operational modules.
          </p>
        </PremiumCard>
      </AdminLayout>
    );
  }

  return (
    <PublicLayout
      navItems={SHOWCASE_NAV}
      transparentHeader
      navActions={
        <div className="flex items-center gap-2">
          <OutlineButton size="sm" onClick={() => setLayoutPreview('auth')}>
            Auth Shell
          </OutlineButton>
          <PrimaryButton size="sm" onClick={() => setLayoutPreview('citizen')}>
            Portal Shell
          </PrimaryButton>
        </div>
      }
    >
      {/* Hero / Branding Showcase */}
      <section className="nivara-grid-bg relative overflow-hidden border-b border-[var(--color-border)] py-16 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[var(--color-emerald-primary)]/12 blur-[140px]"
        />
        <PageContainer>
          <div ref={heroRef} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="gsap-hero-item inline-flex items-center gap-2 rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] px-3.5 py-1.5">
                <Sparkles
                  className="h-3.5 w-3.5 text-[var(--color-emerald-primary)]"
                  aria-hidden="true"
                />
                <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
                  Phase 3 · Design System Verification
                </span>
              </div>

              <div className="gsap-hero-item">
                <BrandMark size="lg" withTagline />
              </div>

              <h1 className="gsap-hero-item type-display text-[var(--color-text-primary)]">
                NIVARA Design System
              </h1>

              <p className="gsap-hero-item type-body-lg max-w-2xl text-[var(--color-text-secondary)]">
                &ldquo;Smarter Properties. Transparent Taxation. Digital Governance.&rdquo; —
                Architectural minimalism, high-contrast emerald precision, and accessible motion.
              </p>

              <div className="gsap-hero-item flex flex-wrap items-center gap-3 pt-2">
                <PrimaryButton onClick={() => setLayoutPreview('citizen')}>
                  Preview CitizenLayout
                </PrimaryButton>
                <OutlineButton onClick={() => setLayoutPreview('admin')}>
                  Preview AdminLayout
                </OutlineButton>
                <OutlineButton onClick={() => setLayoutPreview('auth')}>
                  Preview AuthLayout
                </OutlineButton>
              </div>
            </div>

            <div className="gsap-hero-item lg:col-span-5">
              <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] shadow-[var(--shadow-elevated)]">
                <ArchitecturalFacadeIllustration />
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Colour Palette */}
      <Section id="tokens" surface="secondary">
        <PageContainer className="space-y-8">
          <div>
            <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
              Colour System
            </span>
            <h2 className="type-h2 mt-2 text-[var(--color-text-primary)]">
              Semantic Colour Tokens
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COLOR_PALETTE.map((swatch) => (
              <PremiumCard key={swatch.token} className="flex items-center gap-4 p-4">
                <span
                  aria-hidden="true"
                  className="h-12 w-12 shrink-0 rounded-[var(--radius-md)] border border-[var(--color-border-strong)]"
                  style={{ backgroundColor: `var(${swatch.token})` }}
                />
                <div className="min-w-0">
                  <p className="type-label truncate text-[var(--color-text-primary)]">
                    {swatch.name}
                  </p>
                  <p className="font-mono text-xs text-[var(--color-emerald-primary)]">
                    {swatch.hex}
                  </p>
                  <p className="truncate text-xs text-[var(--color-text-muted)]">{swatch.role}</p>
                </div>
              </PremiumCard>
            ))}
          </div>
        </PageContainer>
      </Section>

      {/* Typography Hierarchy */}
      <Section id="typography">
        <PageContainer className="space-y-8">
          <div>
            <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
              Typography
            </span>
            <h2 className="type-h2 mt-2 text-[var(--color-text-primary)]">
              Manrope &amp; Inter Type Scale
            </h2>
          </div>

          <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            {TYPOGRAPHY_SCALE.map((entry) => (
              <div
                key={entry.name}
                className="flex flex-col justify-between gap-2 px-6 py-4 md:flex-row md:items-center"
              >
                <span className={entry.className}>NIVARA — {entry.name}</span>
                <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                  {entry.spec}
                </span>
              </div>
            ))}
          </div>
        </PageContainer>
      </Section>

      <ShowcaseInteractiveSection />

      {/* Animation Architecture */}
      <Section id="animations" surface="secondary">
        <PageContainer className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="type-caption font-semibold text-[var(--color-emerald-primary)] uppercase">
                Motion Architecture
              </span>
              <h2 className="type-h2 mt-2 text-[var(--color-text-primary)]">
                GSAP ScrollTrigger &amp; Framer Motion
              </h2>
            </div>
            <span className="rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs text-[var(--color-text-secondary)]">
              Reduced Motion: {reducedMotion ? 'Active' : 'Standard'}
            </span>
          </div>

          <motion.div
            {...getMotionProps(reducedMotion, staggerContainerVariants)}
            className="grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            {['Staggered Entrance', 'Smooth Slide-Up', 'Scale Micro-Interaction'].map((item) => (
              <motion.div key={item} variants={staggerItemVariants}>
                <PremiumCard>
                  <div className="flex items-center gap-3">
                    <Layers
                      className="h-5 w-5 text-[var(--color-emerald-primary)]"
                      aria-hidden="true"
                    />
                    <h3 className="type-h4 text-[var(--color-text-primary)]">{item}</h3>
                  </div>
                  <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                    Centralized Framer Motion presets in <code>animations/motion.ts</code>.
                  </p>
                </PremiumCard>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            {...getMotionProps(reducedMotion, slideUpVariants)}
            ref={gsapRevealRef}
            className="grid grid-cols-1 gap-5 md:grid-cols-2"
          >
            <div className="gsap-reveal-card rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h3 className="type-h4 text-[var(--color-text-primary)]">GSAP Scroll Reveal</h3>
              <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                Triggered cleanly via <code>revealOnScroll()</code> with automatic reduced-motion
                fallback.
              </p>
            </div>
            <div className="gsap-reveal-card rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h3 className="type-h4 text-[var(--color-text-primary)]">Zero Competing Timelines</h3>
              <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
                GSAP handles scroll/hero choreography; Framer Motion handles interactive UI state
                transitions.
              </p>
            </div>
          </motion.div>
        </PageContainer>
      </Section>
    </PublicLayout>
  );
}
