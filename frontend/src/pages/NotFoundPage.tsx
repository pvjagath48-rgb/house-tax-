import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LandingFooter } from '../components/landing/LandingFooter';
import { PageContainer, Section } from '../components/layout/PageContainer';
import { PrimaryButton } from '../components/ui/Button';
import { LANDING_NAV_ITEMS } from '../constants/navigation';
import { PublicLayout } from '../layouts/PublicLayout';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <PublicLayout navItems={LANDING_NAV_ITEMS} footerContent={<LandingFooter />}>
      <Section>
        <PageContainer narrow className="py-12 text-center">
          <p className="type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
            404 · PAGE NOT FOUND
          </p>
          <h1 className="type-h1 mt-4 text-[var(--color-text-primary)]">
            The requested route does not exist.
          </h1>
          <p className="type-body mt-3 text-[var(--color-text-secondary)]">
            Return to the NIVARA landing platform to explore property tax services.
          </p>
          <div className="mt-8 flex justify-center">
            <PrimaryButton
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/')}
            >
              Return Home
            </PrimaryButton>
          </div>
        </PageContainer>
      </Section>
    </PublicLayout>
  );
}
