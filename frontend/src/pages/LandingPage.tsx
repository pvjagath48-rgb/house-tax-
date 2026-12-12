import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { initLenisSmoothScroll } from '../animations/lenis';
import { AssessmentPaymentShowcase } from '../components/landing/AssessmentPaymentShowcase';
import { AudienceSection } from '../components/landing/AudienceSection';
import { FeaturesSection } from '../components/landing/FeaturesSection';
import { FinalCtaSection } from '../components/landing/FinalCtaSection';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { ProcessSection } from '../components/landing/ProcessSection';
import { StatisticsSection } from '../components/landing/StatisticsSection';
import { ScrollStorySection } from '../components/landing/ScrollStorySection';
import { TransformationSection } from '../components/landing/TransformationSection';
import { VisionSection } from '../components/landing/VisionSection';
import { OutlineButton, PrimaryButton } from '../components/ui/Button';
import { LANDING_NAV_ITEMS } from '../constants/navigation';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { PublicLayout } from '../layouts/PublicLayout';
import { scrollToSectionById } from '../utils/formatters';

const TRACKED_SECTIONS = ['home', 'about', 'services', 'how-it-works', 'contact'] as const;

export function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<string>('home');

  useEffect(() => {
    if (reducedMotion) return;
    return initLenisSmoothScroll();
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
    const onScroll = () => {
      const scrollMarker = window.scrollY + 140;
      let current = 'home';

      for (const id of TRACKED_SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollMarker) {
          current = id;
        }
      }

      setActiveSection(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <PublicLayout
      navItems={LANDING_NAV_ITEMS}
      transparentHeader
      activeSection={activeSection}
      navActions={
        <>
          <OutlineButton size="sm" onClick={() => navigate('/login')}>
            Citizen Login
          </OutlineButton>
          <PrimaryButton size="sm" onClick={() => navigate('/register')}>
            Get Started
          </PrimaryButton>
        </>
      }
      footerContent={<LandingFooter />}
    >
      <HeroSection />
      <ScrollStorySection />
      <VisionSection />
      <StatisticsSection />
      <FeaturesSection />
      <AssessmentPaymentShowcase />
      <ProcessSection />
      <TransformationSection />
      <AudienceSection />
      <FinalCtaSection />
    </PublicLayout>
  );
}
