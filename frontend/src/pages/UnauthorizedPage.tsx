import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LandingFooter } from '../components/landing/LandingFooter';
import { OutlineButton, PrimaryButton } from '../components/ui/Button';
import { PremiumCard } from '../components/ui/Card';
import { LANDING_NAV_ITEMS } from '../constants/navigation';
import { useAuth } from '../hooks/useAuth';
import { PublicLayout } from '../layouts/PublicLayout';

export function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <PublicLayout navItems={LANDING_NAV_ITEMS} footerContent={<LandingFooter />}>
      <section className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center px-4 py-16">
        <PremiumCard className="w-full p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--color-error)]/30 bg-[var(--color-error)]/10 text-[var(--color-error)]">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="type-caption mt-5 font-semibold tracking-widest text-[var(--color-error)] uppercase">
            Access Restricted · HTTP 403
          </p>
          <h1 className="type-h2 mt-2 text-[var(--color-text-primary)]">
            Unauthorized Portal Access
          </h1>
          <p className="type-body mt-3 text-[var(--color-text-secondary)]">
            Your current role ({user ? user.role.replace('_', ' ') : 'unauthenticated'}) does not
            hold administrative clearance for the requested NIVARA route. All administrative actions
            and analytics are protected by server-side authorization.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to={user ? '/dashboard' : '/login'}>
              <PrimaryButton>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {user ? 'Return to Citizen Dashboard' : 'Go to Login'}
              </PrimaryButton>
            </Link>
            <Link to="/">
              <OutlineButton>Back to Home</OutlineButton>
            </Link>
          </div>
        </PremiumCard>
      </section>
    </PublicLayout>
  );
}
