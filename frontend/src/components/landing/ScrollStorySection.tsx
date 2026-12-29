import { Compass, Layers, Maximize2, ShieldCheck } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { loadGsapBundle, revealMaskedText, revealOnScroll } from '../../animations/gsap';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { canUseArchitecturalScene } from '../../utils/architecturalSceneGate';
import { PageContainer, Section } from '../layout/PageContainer';
import type { ArchitecturalDetailKey } from './ArchitecturalScene';
import { ScenePlaceholder } from './ScenePlaceholder';

const ArchitecturalScene = lazy(() =>
  import('./ArchitecturalScene').then((module) => ({
    default: module.ArchitecturalScene,
  })),
);

interface StoryChapter {
  stage: string;
  eyebrow: string;
  title: string;
  body: string;
  metricLabel: string;
  metricValue: string;
}

const CHAPTERS: readonly StoryChapter[] = [
  {
    stage: 'SECTION 02 / THE APPROACH',
    eyebrow: '01 / CLOSER TO ARCHITECTURE',
    title: 'Move closer. Every surface matters.',
    body: 'As you scroll, the camera glides toward the residence—framing glazing, structural cantilevers, and spatial proportions with architectural precision.',
    metricLabel: 'CAMERA DISTANCE',
    metricValue: '6.2m -> 4.35m',
  },
  {
    stage: 'SECTION 03 / THE PERSPECTIVE',
    eyebrow: '02 / 360° ELEVATION',
    title: 'Every side of the structure, revealed.',
    body: 'The residence rotates smoothly across every facade, connecting front entry courts, side pavilions, and upper terraces into one unified digital twin.',
    metricLabel: 'ORBIT SWEEP',
    metricValue: '220° AXIS',
  },
  {
    stage: 'SECTION 04 / ARCHITECTURAL DETAILS',
    eyebrow: '03 / PRECISION ANATOMY',
    title: 'Every boundary and detail indexed.',
    body: 'Windows, structural mullions, parcel boundaries, and ward location coordinates illuminate in real time—turning physical geometry into verifiable municipal data.',
    metricLabel: 'ACTIVE SUBSYSTEMS',
    metricValue: '4 VERIFIED LAYERS',
  },
  {
    stage: 'SECTION 05 / PROPERTY MANAGEMENT',
    eyebrow: '04 / UNIFIED DOSSIER',
    title: 'From 3D structure to living record.',
    body: 'Your residence transitions seamlessly into a verified municipal property file—ownership deeds, ward mapping, built-up area, and status in one place.',
    metricLabel: 'REGISTRY STATUS',
    metricValue: 'APPROVED · WARD 03',
  },
] as const;

const DETAIL_LAYERS: ReadonlyArray<{
  key: ArchitecturalDetailKey;
  label: string;
  spec: string;
  icon: typeof Maximize2;
}> = [
  {
    key: 'windows',
    label: 'Windows & Glazing',
    spec: 'Curtain glass + upper ribbon',
    icon: Maximize2,
  },
  {
    key: 'structure',
    label: 'Building Structure',
    spec: '2,450 sq.ft · Cantilevered slab',
    icon: Layers,
  },
  {
    key: 'boundaries',
    label: 'Property Boundaries',
    spec: '3,600 sq.ft · 4 survey beacons',
    icon: ShieldCheck,
  },
  {
    key: 'location',
    label: 'Location Details',
    spec: 'Ward 03 · Emerald Park District',
    icon: Compass,
  },
];

export function ScrollStorySection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const storyProgressRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const [activeChapter, setActiveChapter] = useState(0);
  const [selectedDetail, setSelectedDetail] = useState<ArchitecturalDetailKey | null>(null);
  const [shouldMountStory3D, setShouldMountStory3D] = useState(false);

  useEffect(() => {
    if (reducedMotion || shouldMountStory3D || !canUseArchitecturalScene()) return;
    const node = triggerRef.current;
    if (!node || typeof IntersectionObserver !== 'function') return;

    let mountTimer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          // Slight settle delay avoids spinning up a second WebGL context mid-anchor scroll
          mountTimer = window.setTimeout(() => {
            setShouldMountStory3D(true);
            observer.disconnect();
          }, 180);
        } else if (mountTimer) {
          window.clearTimeout(mountTimer);
          mountTimer = 0;
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => {
      if (mountTimer) window.clearTimeout(mountTimer);
      observer.disconnect();
    };
  }, [reducedMotion, shouldMountStory3D]);

  useEffect(() => {
    const section = sectionRef.current;
    const triggerEl = triggerRef.current;
    if (!section || !triggerEl) return;

    const introReveal = revealOnScroll(section.querySelectorAll('.story-intro'), {
      trigger: section,
      y: 20,
      stagger: 0.1,
    });
    const maskReveal = revealMaskedText(section.querySelectorAll('.story-mask-line'), {
      trigger: section,
      stagger: 0.1,
    });

    if (reducedMotion) {
      return () => {
        introReveal?.revert();
        maskReveal?.revert();
      };
    }

    let disposed = false;
    let mm: ReturnType<Awaited<ReturnType<typeof loadGsapBundle>> extends infer B
      ? B extends { gsap: infer G }
        ? G extends { matchMedia: () => infer R }
          ? () => R
          : never
        : never
      : never> | null = null;

    void loadGsapBundle().then((bundle) => {
      if (disposed || !bundle) return;
      const { gsap, ScrollTrigger } = bundle;
      const matcher = gsap.matchMedia();
      mm = matcher;

      // Desktop (>= 1024px): smooth GSAP ScrollTrigger-driven 3D story progression
      matcher.add('(min-width: 1024px)', () => {
        const st = ScrollTrigger.create({
          trigger: triggerEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.55,
          onUpdate: (self) => {
            storyProgressRef.current = self.progress;
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${Math.max(0.06, self.progress)})`;
            }
            const nextIdx = Math.min(
              CHAPTERS.length - 1,
              Math.floor(self.progress * CHAPTERS.length),
            );
            setActiveChapter((prev) => (prev === nextIdx ? prev : nextIdx));
          },
        });

        return () => {
          st.kill();
        };
      });

      // Mobile & Tablet (< 1024px): natural vertical flow without tall pin traps
      matcher.add('(max-width: 1023px)', () => {
        storyProgressRef.current = 0.58;
        return () => {};
      });

      ScrollTrigger.refresh();
    });

    return () => {
      disposed = true;
      mm?.revert();
      introReveal?.revert();
      maskReveal?.revert();
    };
  }, [reducedMotion]);

  const jumpToChapter = (index: number) => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const top = triggerEl.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(triggerEl.offsetHeight - window.innerHeight, 1);
    const ratio = (index + 0.14) / CHAPTERS.length;
    const targetY = top + scrollable * ratio;
    const lenisActive = document.documentElement.classList.contains('lenis');
    if (lenisActive) {
      void import('../../animations/lenis').then(({ scrollToPositionWithLenis }) => {
        if (!scrollToPositionWithLenis(targetY, reducedMotion)) {
          window.scrollTo({
            top: targetY,
            behavior: reducedMotion ? 'auto' : 'smooth',
          });
        }
      });
      return;
    }
    window.scrollTo({
      top: targetY,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const currentChapter = CHAPTERS[activeChapter] ?? CHAPTERS[0]!;
  const showDetailControls = activeChapter === 2 || selectedDetail !== null;
  const showManagementCard = activeChapter === 3;

  return (
    <Section
      id="story"
      surface="secondary"
      className="relative overflow-x-clip border-y border-[var(--color-border)] p-0"
    >
      <div
        id="nivara-story"
        ref={triggerRef}
        className={reducedMotion ? 'relative py-16' : 'relative py-14 lg:h-[380vh] lg:py-0'}
      >
        <div
          ref={sectionRef}
          className={
            reducedMotion
              ? 'flex items-center'
              : 'lg:sticky lg:top-0 lg:flex lg:h-[100svh] lg:items-center lg:overflow-hidden lg:pt-14'
          }
        >
          <div className="nivara-contour-bg absolute inset-0 opacity-55" aria-hidden="true" />
          <div
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(0,229,138,0.08),transparent_36%),linear-gradient(180deg,#0b100e,#050706)]"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full">
            <PageContainer>
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                {/* Left Narrative Column */}
                <div className="story-intro order-2 max-w-md lg:order-1 lg:col-span-4">
                  <p className="type-caption font-semibold tracking-[0.2em] text-[var(--color-lime)] uppercase">
                    {reducedMotion ? '02 / ARCHITECTURAL STORY' : currentChapter.stage}
                  </p>
                  <h2 className="type-h1 mt-4 text-[var(--color-text-primary)]">
                    <span className="text-mask">
                      <span className="story-mask-line text-mask-inner">A property,</span>
                    </span>
                    <span className="text-mask">
                      <span className="story-mask-line text-mask-inner text-[var(--color-metal-light)]">
                        seen in full depth.
                      </span>
                    </span>
                  </h2>
                  <p className="type-body mt-5 text-[var(--color-text-secondary)]">
                    Scroll through the connected story of geometry, boundaries, and verified
                    property records.
                  </p>

                  {/* Interactive Architectural Detail Layers (Section 4) */}
                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    {DETAIL_LAYERS.map((layer) => {
                      const Icon = layer.icon;
                      const isActive =
                        selectedDetail === layer.key || (selectedDetail === null && showDetailControls);
                      return (
                        <button
                          key={layer.key}
                          type="button"
                          onClick={() =>
                            setSelectedDetail((prev) => (prev === layer.key ? null : layer.key))
                          }
                          onMouseEnter={() => setSelectedDetail(layer.key)}
                          onMouseLeave={() => setSelectedDetail(null)}
                          className={`group flex cursor-pointer flex-col items-start rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition-all duration-300 ${
                            isActive
                              ? 'border-[var(--color-lime)]/55 bg-[var(--color-lime-soft)] text-[var(--color-text-primary)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)]/75 text-[var(--color-text-secondary)] hover:border-white/25'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold">
                            <Icon
                              className={`h-3.5 w-3.5 ${
                                isActive
                                  ? 'text-[var(--color-lime)]'
                                  : 'text-[var(--color-emerald-primary)]'
                              }`}
                              aria-hidden="true"
                            />
                            {layer.label}
                          </span>
                          <span className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                            {layer.spec}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Center 3D House Stage */}
                <div className="order-1 h-[48svh] min-h-[320px] lg:order-2 lg:col-span-5 lg:h-[76svh]">
                  {shouldMountStory3D ? (
                    <Suspense fallback={<ScenePlaceholder label="Loading 3D Architectural Story…" />}>
                      <div className="cinematic-3d h-full w-full">
                        <ArchitecturalScene
                          mode="story"
                          storyProgressRef={storyProgressRef}
                          activeDetail={selectedDetail}
                        />
                      </div>
                    </Suspense>
                  ) : (
                    <ScenePlaceholder label="Scroll for Interactive 3D Story" />
                  )}
                </div>

                {/* Right Synchronized Chapter & Property Management Dossier */}
                <div className="relative order-3 lg:col-span-3 lg:min-h-[20rem]">
                  <div className="space-y-4 lg:space-y-0">
                    {CHAPTERS.map((chapter, index) => (
                      <article
                        key={chapter.eyebrow}
                        className={`story-chapter rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]/80 p-5 backdrop-blur-md lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none ${
                          reducedMotion
                            ? ''
                            : `transition-all duration-700 ${
                                index === activeChapter
                                  ? 'lg:translate-y-0 lg:opacity-100'
                                  : 'lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-0 lg:translate-y-6 lg:opacity-0'
                              }`
                        }`}
                        aria-hidden={!reducedMotion && index !== activeChapter}
                      >
                        <div className="editorial-rule mb-4 w-16" />
                        <p className="type-caption font-semibold tracking-[0.18em] text-[var(--color-lime)] uppercase">
                          {chapter.eyebrow}
                        </p>
                        <h3 className="type-h2 mt-3 text-[var(--color-text-primary)]">
                          {chapter.title}
                        </h3>
                        <p className="type-body-sm mt-3 text-[var(--color-text-secondary)]">
                          {chapter.body}
                        </p>

                        <div className="mt-5 flex items-center justify-between border-t border-[var(--color-border)] pt-3.5 text-xs">
                          <span className="tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
                            {chapter.metricLabel}
                          </span>
                          <span className="font-mono font-semibold text-[var(--color-emerald-primary)]">
                            {chapter.metricValue}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>

                  {/* Section 5 Transition Preview Card (Desktop) */}
                  <div
                    className={`mt-5 hidden rounded-[var(--radius-lg)] border border-[var(--color-emerald-border)] bg-[var(--color-surface-elevated)]/95 p-4 shadow-[var(--shadow-card)] transition-all duration-500 lg:block ${
                      showManagementCard && !reducedMotion
                        ? 'translate-y-0 opacity-100'
                        : 'pointer-events-none translate-y-3 opacity-0'
                    }`}
                    aria-hidden={!showManagementCard}
                  >
                    <div className="flex items-center justify-between text-[11px] tracking-[0.14em] uppercase">
                      <span className="text-[var(--color-lime)]">PROPERTY RECORD SYNCED</span>
                      <span className="font-mono text-[var(--color-emerald-primary)]">NIV-2026-041</span>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
                      Ownership deed verified · Ready for server-calculated tax assessment.
                    </p>
                  </div>
                </div>
              </div>
            </PageContainer>
          </div>

          {/* Desktop Scrub Progress & Chapter Jump Controls */}
          {!reducedMotion && (
            <div
              className="mt-6 hidden flex-col items-center gap-2.5 lg:absolute lg:bottom-7 lg:left-1/2 lg:z-20 lg:mt-0 lg:flex lg:-translate-x-1/2"
              aria-label="Story progress"
            >
              <div className="flex items-center gap-2">
                {CHAPTERS.map((chapter, index) => (
                  <button
                    key={chapter.eyebrow}
                    type="button"
                    onClick={() => jumpToChapter(index)}
                    aria-label={`Jump to ${chapter.eyebrow}`}
                    className="cursor-pointer py-1.5 focus-visible:outline-none"
                  >
                    <span
                      className={`block h-1 rounded-full transition-all duration-500 ${
                        index === activeChapter
                          ? 'w-10 bg-[var(--color-lime)]'
                          : 'w-2.5 bg-white/25 hover:bg-white/50'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="h-[2px] w-48 overflow-hidden rounded-full bg-white/10">
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-left bg-gradient-to-r from-[var(--color-emerald-primary)] to-[var(--color-lime)]"
                  style={{ transform: 'scaleX(0.06)' }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
