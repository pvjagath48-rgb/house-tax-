import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LandingFooter } from '../components/landing/LandingFooter';
import { PageContainer, Section } from '../components/layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../components/ui/Button';
import { PremiumCard } from '../components/ui/Card';
import { LANDING_NAV_ITEMS } from '../constants/navigation';
import { PublicLayout } from '../layouts/PublicLayout';

export interface LegalInfoPageProps {
  topic: 'privacy' | 'terms' | 'contact';
}

const CONTENT = {
  privacy: {
    eyebrow: 'LEGAL · PRIVACY',
    title: 'Privacy Policy',
    summary:
      'NIVARA is designed with strict data minimization, database Row Level Security, and server-side verification.',
    points: [
      'Citizen property records, tax assessments, and receipts are scoped exclusively to the authenticated property owner and authorized municipal administrators.',
      'Payment card credentials are never stored by NIVARA; online transactions are processed via verified gateway tokens.',
      'Uploaded ownership documents are stored in private access-controlled storage buckets with strict file validation.',
    ],
  },
  terms: {
    eyebrow: 'LEGAL · TERMS',
    title: 'Terms and Conditions',
    summary:
      'Guidelines governing digital property registration, tax assessment review, and online payments on NIVARA.',
    points: [
      'Submitted property details remain unverified until reviewed and approved by authorized municipal administrators.',
      'Tax assessments are generated server-side from administrator-configured rules and preserved with rule version snapshots.',
      'Official receipts are issued strictly from verified payment transaction records.',
    ],
  },
  contact: {
    eyebrow: 'SUPPORT · CONTACT',
    title: 'Municipal Help & Support',
    summary:
      'Official municipal helpdesk channels and contact endpoints are configured per deployment.',
    points: [
      'Property verification inquiries and assessment corrections are handled inside the Citizen Portal once authenticated.',
      'Configured municipal contact addresses and grievance portals appear here when supplied by the deploying authority.',
    ],
  },
} as const;

export function LegalInfoPage({ topic }: LegalInfoPageProps) {
  const navigate = useNavigate();
  const data = CONTENT[topic];

  return (
    <PublicLayout
      navItems={LANDING_NAV_ITEMS}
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
      <Section>
        <PageContainer narrow className="space-y-8">
          <OutlineButton
            size="sm"
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/')}
          >
            Back to Platform
          </OutlineButton>

          <div>
            <p className="type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              {data.eyebrow}
            </p>
            <h1 className="type-h1 mt-3 text-[var(--color-text-primary)]">{data.title}</h1>
            <p className="type-body-lg mt-4 text-[var(--color-text-secondary)]">{data.summary}</p>
          </div>

          <PremiumCard interactive={false} className="space-y-4">
            {data.points.map((point) => (
              <p
                key={point}
                className="type-body border-b border-[var(--color-border)] pb-4 text-[var(--color-text-secondary)] last:border-b-0 last:pb-0"
              >
                {point}
              </p>
            ))}
          </PremiumCard>
        </PageContainer>
      </Section>
    </PublicLayout>
  );
}
