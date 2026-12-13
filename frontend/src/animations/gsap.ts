import type gsap from 'gsap';

export interface MotionHandle {
  revert: () => void;
}

type GsapBundle = {
  gsap: typeof gsap;
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger;
};

let gsapBundlePromise: Promise<GsapBundle> | null = null;

export function loadGsapBundle(): Promise<GsapBundle | null> {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    typeof window.requestAnimationFrame !== 'function'
  ) {
    return Promise.resolve(null);
  }

  if (!gsapBundlePromise) {
    gsapBundlePromise = Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
      ([gsapMod, stMod]) => {
        const gsapInstance = gsapMod.default;
        gsapInstance.registerPlugin(stMod.ScrollTrigger);
        return { gsap: gsapInstance, ScrollTrigger: stMod.ScrollTrigger };
      },
    );
  }

  return gsapBundlePromise;
}

export function prefersReducedMotionQuery(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function runAsyncGsapContext(
  setup: (bundle: GsapBundle) => void,
  scope?: Element | object,
): MotionHandle | null {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    typeof window.requestAnimationFrame !== 'function'
  ) {
    return null;
  }

  let disposed = false;
  let ctx: gsap.Context | null = null;

  void loadGsapBundle().then((bundle) => {
    if (disposed || !bundle) return;
    ctx = bundle.gsap.context(() => {
      setup(bundle);
    }, scope);
  });

  return {
    revert: () => {
      disposed = true;
      ctx?.revert();
      ctx = null;
    },
  };
}

export function revealOnScroll(
  targets: gsap.TweenTarget,
  options?: {
    trigger?: gsap.DOMTarget;
    y?: number;
    duration?: number;
    stagger?: number;
    start?: string;
  },
): MotionHandle | null {
  return runAsyncGsapContext(({ gsap: g }) => {
    if (prefersReducedMotionQuery()) {
      g.set(targets, { opacity: 1, y: 0, clearProps: 'transform' });
      return;
    }

    g.fromTo(
      targets,
      { opacity: 0, y: options?.y ?? 24 },
      {
        opacity: 1,
        y: 0,
        duration: options?.duration ?? 0.75,
        stagger: options?.stagger ?? 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: (options?.trigger ?? targets) as gsap.DOMTarget,
          start: options?.start ?? 'top 86%',
          once: true,
        },
      },
    );
  });
}

export function heroEntranceTimeline(
  container: HTMLElement | null,
  selectors: string[],
): MotionHandle | null {
  if (!container) return null;

  return runAsyncGsapContext(
    ({ gsap }) => {
      const targets = selectors.flatMap((selector) =>
        Array.from(container.querySelectorAll(selector)),
      );
      if (targets.length === 0) return;

      if (prefersReducedMotionQuery()) {
        gsap.set(targets, { opacity: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        targets,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform',
        },
      );
    },
    container,
  );
}

export function createCinematicHeroTimeline(container: HTMLElement | null): MotionHandle | null {
  if (!container) return null;

  return runAsyncGsapContext(
    ({ gsap }) => {
      const bg = container.querySelector('.hero-bg-layer');
      const titleLines = container.querySelectorAll('.hero-title-line');
      const actions = container.querySelector('.hero-actions');

      if (prefersReducedMotionQuery()) {
        gsap.set([bg, ...Array.from(titleLines), actions].filter(Boolean), {
          opacity: 1,
          y: 0,
          scale: 1,
        });
        return;
      }

      // Subtle transform reveal keeping initial paint opaque and layout-shift free
      if (titleLines.length > 0) {
        gsap.fromTo(
          titleLines,
          { y: 6 },
          {
            y: 0,
            duration: 0.5,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform',
          },
        );
      }

      if (bg) {
        gsap.to(bg, {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: {
            trigger: container,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    },
    container,
  );
}

export function revealMaskedText(
  targets: gsap.TweenTarget,
  options?: {
    trigger?: gsap.DOMTarget;
    duration?: number;
    stagger?: number;
    start?: string;
  },
): MotionHandle | null {
  return runAsyncGsapContext(({ gsap: g }) => {
    if (prefersReducedMotionQuery()) {
      g.set(targets, { yPercent: 0, opacity: 1, clearProps: 'transform' });
      return;
    }

    g.fromTo(
      targets,
      { yPercent: 108, opacity: 0.01 },
      {
        yPercent: 0,
        opacity: 1,
        duration: options?.duration ?? 0.85,
        stagger: options?.stagger ?? 0.1,
        ease: 'power4.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: (options?.trigger ?? targets) as gsap.DOMTarget,
          start: options?.start ?? 'top 86%',
          once: true,
        },
      },
    );
  });
}

export function revealImageFrame(
  targets: gsap.TweenTarget,
  options?: {
    trigger?: gsap.DOMTarget;
    duration?: number;
    start?: string;
  },
): MotionHandle | null {
  return runAsyncGsapContext(({ gsap: g }) => {
    if (prefersReducedMotionQuery()) {
      g.set(targets, {
        clipPath: 'inset(0% 0% 0% 0% round 20px)',
        scale: 1,
        opacity: 1,
        clearProps: 'transform',
      });
      return;
    }

    g.fromTo(
      targets,
      {
        clipPath: 'inset(10% 4% 10% 4% round 20px)',
        scale: 1.06,
        opacity: 0.4,
      },
      {
        clipPath: 'inset(0% 0% 0% 0% round 20px)',
        scale: 1,
        opacity: 1,
        duration: options?.duration ?? 1.05,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: (options?.trigger ?? targets) as gsap.DOMTarget,
          start: options?.start ?? 'top 84%',
          once: true,
        },
      },
    );
  });
}

export function animateProgressLine(
  lineEl: HTMLElement | null,
  triggerEl: HTMLElement | null,
): MotionHandle | null {
  if (!lineEl || !triggerEl) return null;

  return runAsyncGsapContext(({ gsap }) => {
    if (prefersReducedMotionQuery()) {
      gsap.set(lineEl, { scaleX: 1, opacity: 1 });
      return;
    }

    gsap.fromTo(
      lineEl,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: 1.05,
        ease: 'power3.out',
        transformOrigin: 'left center',
        scrollTrigger: {
          trigger: triggerEl,
          start: 'top 78%',
          once: true,
        },
      },
    );
  });
}
