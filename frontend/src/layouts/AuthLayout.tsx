import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArchitecturalFacadeIllustration } from '../assets/ArchitecturalVisuals';
import { BrandMark } from '../components/common/BrandMark';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footerNote?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footerNote }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[var(--color-bg-primary)] lg:grid-cols-12">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-10 lg:col-span-5 lg:flex">
        <div className="relative z-10">
          <Link to="/" aria-label="Return to NIVARA home">
            <BrandMark size="md" withTagline />
          </Link>
        </div>

        <div className="relative z-10 my-8 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)]">
          <ArchitecturalFacadeIllustration className="h-72 object-cover" />
        </div>

        <div className="relative z-10">
          <p className="type-h4 text-[var(--color-text-primary)]">
            Transparent Municipal Property Governance
          </p>
          <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">
            Smarter Properties. Transparent Taxation. Digital Governance.
          </p>
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandMark size="sm" withTagline />
          </div>

          <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
            <h1 className="type-h2 text-[var(--color-text-primary)]">{title}</h1>
            {subtitle && (
              <p className="type-body-sm mt-2 text-[var(--color-text-secondary)]">{subtitle}</p>
            )}
            <div className="mt-6">{children}</div>
          </div>

          {footerNote && (
            <div className="type-body-sm mt-6 text-center text-[var(--color-text-secondary)]">
              {footerNote}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
