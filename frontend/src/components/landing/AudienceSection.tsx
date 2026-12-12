import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Building,
  CheckCircle2,
  ClipboardCheck,
  Shield,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { revealMaskedText, revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../ui/Button';

const CITIZEN_STREAM = [
  'Register properties with private document uploads',
  'Inspect rule-backed tax assessments anytime',
  'Pay outstanding dues online & download PDF receipts',
  'Receive categorized in-app notices & reminders',
] as const;

const ADMIN_CONTROLS = [
  { label: 'Verification Queue', value: 'Approve / Reject with Audit Trail' },
  { label: 'Ward & Rule Engine', value: 'Versioned Municipal Tariffs' },
  { label: 'Collection Analytics', value: 'Live Ward & Defaulter Insights' },
  { label: '13-Report Export Suite', value: 'CSV · XLSX · PDF · JSON' },
] as const;

export function AudienceSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const maskCtx = revealMaskedText(el.querySelectorAll('.audience-mask'), {
      trigger: el,
      stagger: 0.1,
    });
    const ctx = revealOnScroll(el.querySelectorAll('.audience-reveal'), {
      trigger: el,
      stagger: 0.1,
    });
    return () => {
      maskCtx?.revert();
      ctx?.revert();
    };
  }, []);

  return (
    <div ref={sectionRef}>
      {/* 5. CITIZEN EXPERIENCE */}
      <Section
        surface="secondary"
        className="relative overflow-hidden border-t border-[var(--color-border)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-6 right-0 font-display text-[clamp(4.5rem,14vw,12rem)] font-extrabold leading-none tracking-[-0.06em] text-white/[0.024] select-none"
        >
          CITIZEN
        </div>

        <PageContainer className="relative z-10 space-y-12">
          <div>
            <p className="audience-reveal type-caption font-semibold tracking-[0.2em] text-[var(--color-emerald-primary)] uppercase">
              06 / BUILT FOR EVERYONE
            </p>
            <h2 className="type-display mt-3 text-[var(--color-text-primary)]">
              <span className="text-mask">
                <span className="audience-mask text-mask-inner">CITIZEN</span>
              </span>
              <span className="text-mask">
                <span className="audience-mask text-mask-inner text-[var(--color-lime)]">
                  EXPERIENCE.
                </span>
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Overlapping Citizen Portal Preview */}
            <div className="audience-reveal relative lg:col-span-7">
              <div className="rounded-[var(--radius-xl)] border border-[var(--color-emerald-border)] bg-gradient-to-br from-[#0e1914] to-[#070b09] p-6 shadow-[var(--shadow-elevated)] sm:p-8">
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                  <div className="flex items-center gap-2.5">
                    <Building
                      className="h-4 w-4 text-[var(--color-emerald-primary)]"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold tracking-[0.16em] text-[var(--color-text-primary)] uppercase">
                      CITIZEN PORTAL WORKSPACE
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-emerald-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-emerald-primary)]">
                    <Bell className="h-3 w-3" aria-hidden="true" />2 Updates
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#0b110e] p-4">
                    <span className="text-[11px] text-[var(--color-text-muted)] uppercase">
                      Properties
                    </span>
                    <p className="mt-1 font-display text-2xl font-bold text-[var(--color-text-primary)]">
                      02
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--color-emerald-primary)]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      All Verified
                    </span>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#0b110e] p-4">
                    <span className="text-[11px] text-[var(--color-text-muted)] uppercase">
                      Current Due
                    </span>
                    <p className="mt-1 font-mono text-2xl font-bold text-[var(--color-lime)]">
                      ₹9,034
                    </p>
                    <span className="mt-1 block text-[11px] text-[var(--color-text-secondary)]">
                      Due in 18 days
                    </span>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-lime)]/35 bg-[var(--color-lime-soft)] p-4">
                    <span className="text-[11px] text-[var(--color-lime)] uppercase">
                      Receipts Issued
                    </span>
                    <p className="mt-1 font-display text-2xl font-bold text-[var(--color-text-primary)]">
                      06
                    </p>
                    <span className="mt-1 block text-[11px] text-[var(--color-metal-light)]">
                      PDF Ready
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <p className="audience-reveal type-body-lg text-[var(--color-text-secondary)]">
                A calm, self-service portal built for property owners—bringing registration,
                assessments, payments, and receipts together without municipal office queues.
              </p>

              <ul className="space-y-3 border-t border-[var(--color-border)] pt-5">
                {CITIZEN_STREAM.map((item) => (
                  <li
                    key={item}
                    className="audience-reveal flex items-center gap-3 text-sm text-[var(--color-text-primary)]"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-lime)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="audience-reveal pt-2">
                <PrimaryButton
                  size="sm"
                  rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => navigate('/login')}
                >
                  Launch Citizen Portal
                </PrimaryButton>
              </div>
            </div>
          </div>
        </PageContainer>
      </Section>

      {/* 6. ADMINISTRATION */}
      <Section className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-bg-primary)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-6 left-0 font-display text-[clamp(4rem,13vw,11rem)] font-extrabold leading-none tracking-[-0.06em] text-white/[0.022] select-none"
        >
          GOVERNANCE
        </div>

        <PageContainer className="relative z-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <p className="audience-reveal type-caption font-semibold tracking-[0.22em] text-[var(--color-metal-light)] uppercase">
                06 / ADMINISTRATION
              </p>
              <h2 className="type-display text-[var(--color-text-primary)]">
                <span className="text-mask">
                  <span className="audience-mask text-mask-inner">MUNICIPAL</span>
                </span>
                <span className="text-mask">
                  <span className="audience-mask text-mask-inner text-[var(--color-emerald-primary)]">
                    COMMAND.
                  </span>
                </span>
              </h2>
              <p className="audience-reveal type-body-lg text-[var(--color-text-secondary)]">
                Municipal administrators verify property submissions, configure versioned tax
                rules, monitor ward-level collections, and export audited reports from one console.
              </p>

              <div className="audience-reveal pt-1">
                <OutlineButton
                  size="sm"
                  leftIcon={<Shield className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => navigate('/admin/login')}
                >
                  Administrator Console
                </OutlineButton>
              </div>
            </div>

            {/* Municipal Operations Strip & Analytics Preview */}
            <div className="audience-reveal lg:col-span-7">
              <div className="rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-elevated)] sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                  <div className="flex items-center gap-2.5">
                    <BarChart3
                      className="h-4 w-4 text-[var(--color-lime)]"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold tracking-[0.16em] text-[var(--color-text-primary)] uppercase">
                      MUNICIPAL OPERATIONS SUITE
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <ClipboardCheck className="h-3.5 w-3.5 text-[var(--color-emerald-primary)]" />
                      RLS Enforced
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Activity className="h-3.5 w-3.5 text-[var(--color-lime)]" />
                      Audited
                    </span>
                  </div>
                </div>

                {/* Editorial Ward Collection Bars */}
                <div className="mt-6 space-y-3">
                  {[
                    { ward: 'WARD 01 · Central Civic', pct: 92 },
                    { ward: 'WARD 03 · Emerald Park', pct: 86 },
                    { ward: 'WARD 02 · Northridge', pct: 74 },
                  ].map((item) => (
                    <div key={item.ward} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--color-text-secondary)]">{item.ward}</span>
                        <span className="font-mono font-semibold text-[var(--color-lime)]">
                          {item.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[var(--color-emerald-primary)] to-[var(--color-lime)]"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
                  {ADMIN_CONTROLS.map((ctrl) => (
                    <div
                      key={ctrl.label}
                      className="flex items-baseline justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3.5 py-2.5"
                    >
                      <span className="text-xs font-medium text-[var(--color-text-primary)]">
                        {ctrl.label}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        {ctrl.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </Section>
    </div>
  );
}
