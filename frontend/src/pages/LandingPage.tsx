import { lazy, Suspense, useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { OutlineButton, PrimaryButton } from '../components/ui/Button';
import { LANDING_NAV_ITEMS } from '../constants/navigation';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { PublicLayout } from '../layouts/PublicLayout';
import { scrollToSectionById } from '../utils/formatters';

const LazyLandingBelowFold = lazy(() =>
  import('../components/landing/LandingBelowFold').then((mod) => ({
    default: mod.LandingBelowFold,
  })),
);


const TRACKED_SECTIONS = ['home', 'about', 'services', 'how-it-works', 'contact'] as const;

export function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<string>('home');

  useEffect(() => {
    if (reducedMotion) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void import('../animations/lenis').then(({ initLenisSmoothScroll }) => {
      if (cancelled) return;
      cleanup = initLenisSmoothScroll();
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      window.setTimeout(() => {
        scrollToSectionById(targetId, reducedMotion);
      }, 60);
    }
  }, [location.hash, reducedMotion]);

  useEffect(() => {
    let sectionTops: Array<{ id: string; top: number }> = [];
    let rafPending = false;

    const measureSections = () => {
      sectionTops = TRACKED_SECTIONS.map((id) => {
        const el = document.getElementById(id);
        return { id, top: el ? el.offsetTop : Number.POSITIVE_INFINITY };
      });
    };

    const computeActive = () => {
      rafPending = false;
      const scrollMarker = window.scrollY + 140;
      let current = 'home';

      for (const entry of sectionTops) {
        if (entry.top <= scrollMarker) {
          current = entry.id;
        }
      }

      setActiveSection((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(computeActive);
    };

    const onResize = () => {
      measureSections();
      computeActive();
    };

    measureSections();
    computeActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <PublicLayout
      navItems={LANDING_NAV_ITEMS}
      transparentHeader
      activeSection={activeSection}
      navActions={
        <>
          <div className="flex items-center gap-2">
            <OutlineButton size="sm" onClick={() => navigate('/login')}>
              Citizen Login
            </OutlineButton>
            <PrimaryButton size="sm" onClick={() => navigate('/register')}>
              Get Started
            </PrimaryButton>
          </div>
          <div className="ml-1 flex items-center border-l border-white/15 pl-3">
            <OutlineButton
              size="sm"
              leftIcon={<Shield className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => navigate('/admin/login')}
            >
              Admin Login
            </OutlineButton>
          </div>
        </>
      }
      footerContent={<LandingFooter />}
    >
      <HeroSection />
      <Suspense
        fallback={
          <div
            aria-label="Loading landing page sections"
            className="min-h-[220vh] bg-[var(--color-bg-primary)]"
          />
        }
      >
        <LazyLandingBelowFold />
      </Suspense>
    </PublicLayout>
  );
}
