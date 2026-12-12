import { ArrowUpRight, Building2, CheckCircle2, Layers3, MapPin } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { revealImageFrame, revealMaskedText, revealOnScroll } from '../../animations/gsap';
import { PageContainer, Section } from '../layout/PageContainer';
import { OutlineButton } from '../ui/Button';

const PROPERTY_PILLARS = [
  {
    code: '01',
    label: 'Unified Parcel Identity',
    detail: 'Structured municipal property IDs linking ownership, ward, and dimensions.',
    icon: Building2,
  },
  {
    code: '02',
    label: 'Verified Ownership Vault',
    detail: 'Private encrypted deed & building plan storage with server-signed access.',
    icon: Layers3,
  },
  {
    code: '03',
    label: 'Geospatial Ward Mapping',
    detail: 'Every residential, commercial, and mixed-use asset indexed to its ward.',
    icon: MapPin,
  },
] as const;

export function FeaturesSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const maskCtx = revealMaskedText(el.querySelectorAll('.property-mask'), {
      trigger: el,
      stagger: 0.1,
    });
    const frameCtx = revealImageFrame(el.querySelectorAll('.property-frame'), {
      trigger: el,
    });
    const listCtx = revealOnScroll(el.querySelectorAll('.property-reveal'), {
      trigger: el,
      stagger: 0.1,
    });
    return () => {
      maskCtx?.revert();
      frameCtx?.revert();
      listCtx?.revert();
    };
  }, []);

  return (
    <Section
      id="services"
      surface="secondary"
      className="relative overflow-hidden border-t border-[var(--color-border)]"
    >
      {/* Oversized Editorial Backdrop Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 right-0 font-display text-[clamp(5.5rem,17vw,15rem)] font-extrabold leading-none tracking-[-0.06em] text-white/[0.025] select-none"
      >
        PROPERTY
      </div>

      <PageContainer>
        <div ref={sectionRef} className="space-y-14">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="property-reveal type-caption font-semibold tracking-[0.22em] text-[var(--color-lime)] uppercase">
                01 / THE PROPERTY · EVERYTHING. CONNECTED.
              </p>
              <h2 className="type-display mt-4 text-[var(--color-text-primary)]">
                <span className="text-mask">
                  <span className="property-mask text-mask-inner">THE PROPERTY</span>
                </span>
                <span className="text-mask">
                  <span className="property-mask text-mask-inner text-[var(--color-metal-light)]">
                    AS LIVING ARCHITECTURE.
                  </span>
                </span>
              </h2>
            </div>

            <div className="property-reveal max-w-sm">
              <p className="type-body text-[var(--color-text-secondary)]">
                Manage property information, architectural classifications, and verified ownership
                records through one cohesive digital platform.
              </p>
            </div>
          </div>

          {/* Asymmetric Overlapping Architectural Visual + Floating Record Card */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="relative lg:col-span-7">
              <div className="property-frame overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-bg-primary)] shadow-[var(--shadow-elevated)]">
                <img
                  src="/images/hero-architecture.svg"
                  alt="Architectural silhouette of illuminated dark glass civic property"
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover opacity-90"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#050706]/85 via-transparent to-[#00e58a]/10"
                />
              </div>

              {/* Overlapping Glass Dossier Card */}
              <div className="property-reveal relative z-10 -mt-12 ml-4 mr-4 rounded-[var(--radius-xl)] border border-[var(--color-emerald-border)] bg-[#0b120f]/92 p-5 shadow-[var(--shadow-elevated)] backdrop-blur-xl sm:ml-auto sm:mr-6 sm:-mt-20 sm:max-w-sm sm:p-6">
                <div className="flex items-center justify-between text-[11px] font-semibold tracking-[0.16em] uppercase">
                  <span className="text-[var(--color-lime)]">PARCEL DOSSIER</span>
                  <span className="inline-flex items-center gap-1 text-[var(--color-emerald-primary)]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    VERIFIED
                  </span>
                </div>
                <p className="mt-2 font-display text-lg font-bold text-[var(--color-text-primary)]">
                  Emerald Crest Residence
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-3 text-xs">
                  <div>
                    <span className="block text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                      Built-Up
                    </span>
                    <span className="font-mono font-semibold text-[var(--color-text-primary)]">
                      2,450 sf
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                      Ward
                    </span>
                    <span className="font-mono font-semibold text-[var(--color-text-primary)]">
                      WARD-03
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] tracking-wider text-[var(--color-text-muted)] uppercase">
                      Usage
                    </span>
                    <span className="font-mono font-semibold text-[var(--color-emerald-primary)]">
                      SELF
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <div className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
                {PROPERTY_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.code}
                      className="property-reveal group flex items-start gap-4 py-5 transition-colors"
                    >
                      <span className="mt-0.5 font-mono text-xs font-semibold text-[var(--color-lime)]">
                        {pillar.code}
                      </span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Icon
                            className="h-4 w-4 text-[var(--color-emerald-primary)]"
                            aria-hidden="true"
                          />
                          <h3 className="type-h4 text-[var(--color-text-primary)]">
                            {pillar.label}
                          </h3>
                        </div>
                        <p className="type-body-sm mt-1.5 text-[var(--color-text-secondary)]">
                          {pillar.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="property-reveal pt-2">
                <OutlineButton
                  rightIcon={<ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => navigate('/properties/register')}
                >
                  Register a Property
                </OutlineButton>
              </div>
            </div>
          </div>
        </div>
      </PageContainer>
    </Section>
  );
}
