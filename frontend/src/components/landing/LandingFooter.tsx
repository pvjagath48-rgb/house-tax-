import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { scrollToSectionById } from '../../utils/formatters';
import { BrandMark } from '../common/BrandMark';

interface FooterLinkItem {
  label: string;
  to: string;
}

const PLATFORM_LINKS: readonly FooterLinkItem[] = [
  { label: 'Home', to: '#home' },
  { label: 'About', to: '#about' },
  { label: 'Services', to: '#services' },
  { label: 'How It Works', to: '#how-it-works' },
];

const CITIZEN_LINKS: readonly FooterLinkItem[] = [
  { label: 'Login', to: '/login' },
  { label: 'Register', to: '/register' },
  { label: 'Property Management', to: '#services' },
  { label: 'Payment Information', to: '#how-it-works' },
];

const LEGAL_LINKS: readonly FooterLinkItem[] = [
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms and Conditions', to: '/terms' },
  { label: 'Contact', to: '/contact' },
];

export function LandingFooter() {
  const year = new Date().getFullYear();
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const renderLink = (item: FooterLinkItem) => {
    if (item.to.startsWith('#')) {
      return (
        <a
          key={item.label}
          href={item.to}
          onClick={(e) => {
            e.preventDefault();
            if (location.pathname !== '/') {
              navigate(`/${item.to}`);
              return;
            }
            scrollToSectionById(item.to, reducedMotion);
          }}
          className="type-body-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-emerald-primary)]"
        >
          {item.label}
        </a>
      );
    }

    return (
      <Link
        key={item.label}
        to={item.to}
        className="type-body-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-emerald-primary)]"
      >
        {item.label}
      </Link>
    );
  };

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <BrandMark size="md" withTagline />
          <p className="type-body-sm max-w-sm text-[var(--color-text-secondary)]">
            &ldquo;Smarter Properties. Transparent Taxation. Digital Governance.&rdquo;
          </p>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h3 className="type-caption font-semibold tracking-[0.16em] text-[var(--color-text-primary)] uppercase">
            PLATFORM
          </h3>
          <ul className="flex flex-col gap-2.5">
            {PLATFORM_LINKS.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 lg:col-span-3">
          <h3 className="type-caption font-semibold tracking-[0.16em] text-[var(--color-text-primary)] uppercase">
            CITIZEN
          </h3>
          <ul className="flex flex-col gap-2.5">
            {CITIZEN_LINKS.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h3 className="type-caption font-semibold tracking-[0.16em] text-[var(--color-text-primary)] uppercase">
            LEGAL
          </h3>
          <ul className="flex flex-col gap-2.5">
            {LEGAL_LINKS.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 sm:flex-row sm:items-center">
        <p className="text-xs text-[var(--color-text-muted)]">
          &copy; {year} NIVARA Digital Property Tax Management Platform. All rights reserved.
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Independent Digital Municipal Governance Platform
        </p>
      </div>
    </div>
  );
}
