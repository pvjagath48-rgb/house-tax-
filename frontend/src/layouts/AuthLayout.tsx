import { motion } from 'framer-motion';
import { Lock, ShieldCheck, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getMotionProps, slideUpVariants } from '../animations/motion';
import { BrandMark } from '../components/common/BrandMark';
import { useReducedMotion } from '../hooks/useReducedMotion';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  badge?: string;
  children: ReactNode;
  footerNote?: ReactNode;
}

const TRUST_SIGNALS = [
  { label: 'Row-Level Security', icon: ShieldCheck },
  { label: 'Encrypted Vault', icon: Lock },
  { label: 'Verified Audits', icon: Sparkles },
] as const;

export function AuthLayout({
  title,
  subtitle,
  badge = 'NIVARA DIGITAL PORTAL',
  children,
  footerNote,
}: AuthLayoutProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="relative grid min-h-screen grid-cols-1 overflow-hidden bg-[var(--color-bg-primary)] lg:grid-cols-12">
      {/* Architectural Background Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-[var(--color-bg-secondary)] p-10 lg:col-span-5 lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src="/images/hero-architecture.svg"
            alt=""
            className="h-full w-full object-cover opacity-45"
          />
          <div className="nivara-grid-bg absolute inset-0 opacity-45" />
          <div className="nivara-contour-bg absolute inset-0 opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050706] via-[#050706]/65 to-[#050706]/80" />
          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[var(--color-emerald-primary)]/14 blur-[110px]" />
          <div className="absolute top-1/4 right-0 h-56 w-56 rounded-full bg-[var(--color-lime)]/10 blur-[100px]" />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" aria-label="Return to NIVARA home">
            <BrandMark size="md" withTagline />
          </Link>
          <span className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-[10px] tracking-[0.18em] text-[var(--color-lime)] uppercase backdrop-blur-md">
            LIVE GOVERNANCE
          </span>
        </div>

        <div className="relative z-10 my-auto space-y-6">
          <div className="editorial-rule w-20" />
          <p className="font-mono text-xs tracking-[0.22em] text-[var(--color-emerald-primary)] uppercase">
            ARCHITECTURAL TAX PLATFORM
          </p>
          <h2 className="type-h1 text-[var(--color-text-primary)]">
            Transparent Property Governance.
          </h2>
          <p className="type-body max-w-md text-[var(--color-text-secondary)]">
            Smarter Properties. Transparent Taxation. Digital Governance. Every property record,
            assessment, and verified payment secured in one unified workspace.
          </p>

          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {TRUST_SIGNALS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-[var(--radius-md)] border border-white/10 bg-[#0b100e]/75 p-3 backdrop-blur-md"
                >
                  <Icon className="h-4 w-4 text-[var(--color-lime)]" aria-hidden="true" />
                  <p className="mt-2 text-[11px] font-medium text-[var(--color-metal-light)]">
                    {item.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-[var(--color-text-muted)]">
          <span>Municipal Citizen &amp; Admin Gateway</span>
          <span className="font-mono text-[var(--color-emerald-primary)]">TLS · RLS</span>
        </div>
      </aside>

      {/* Glass Form Stage */}
      <main className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="nivara-grid-bg absolute inset-0 opacity-25" />
          <div className="absolute top-1/3 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-emerald-primary)]/8 blur-[130px]" />
        </div>

        <motion.div
          {...getMotionProps(reducedMotion, slideUpVariants)}
          className="relative z-10 w-full max-w-lg"
        >
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link to="/" aria-label="Return to NIVARA home">
              <BrandMark size="sm" withTagline />
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-white/15 bg-[#0b100e]/80 p-6 shadow-[0_32px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-8">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--color-lime)] to-transparent opacity-80"
            />

            <p className="font-mono text-[10px] font-semibold tracking-[0.22em] text-[var(--color-lime)] uppercase">
              {badge}
            </p>
            <h1 className="type-h2 mt-2 text-[var(--color-text-primary)]">{title}</h1>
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
        </motion.div>
      </main>
    </div>
  );
}
