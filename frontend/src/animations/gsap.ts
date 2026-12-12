import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let registered = false;

export function ensureGsapRegistered(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    typeof window.requestAnimationFrame !== 'function'
  ) {
    return false;
  }
  if (!registered) {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
  return true;
}

export function prefersReducedMotionQuery(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
): gsap.Context | null {
  if (!ensureGsapRegistered()) {
    return null;
  }
  return gsap.context(() => {
    if (prefersReducedMotionQuery()) {
      gsap.set(targets, { opacity: 1, y: 0, clearProps: 'transform' });
      return;
    }

    gsap.fromTo(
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
): gsap.Context | null {
  if (!container || !ensureGsapRegistered()) return null;

  return gsap.context(() => {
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
  }, container);
}

export function createCinematicHeroTimeline(container: HTMLElement | null): gsap.Context | null {
  if (!container || !ensureGsapRegistered()) return null;

  return gsap.context(() => {
    const bg = container.querySelector('.hero-bg-layer');
    const brand = container.querySelector('.hero-brand-line');
    const eyebrow = container.querySelector('.hero-eyebrow');
    const titleLines = container.querySelectorAll('.hero-title-line');
    const subtitle = container.querySelector('.hero-subtitle');
    const actions = container.querySelector('.hero-actions');
    const scrollCue = container.querySelector('.hero-scroll-cue');

    if (prefersReducedMotionQuery()) {
      gsap.set(
        [bg, brand, eyebrow, ...Array.from(titleLines), subtitle, actions, scrollCue].filter(
          Boolean,
        ),
        {
          opacity: 1,
          y: 0,
          scale: 1,
        },
      );
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    if (bg) {
      tl.fromTo(bg, { opacity: 0.35, scale: 1.07 }, { opacity: 1, scale: 1, duration: 1.25 }, 0);
    }
    if (brand) {
      tl.fromTo(brand, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.5 }, 0.15);
    }
    if (eyebrow) {
      tl.fromTo(eyebrow, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.55 }, 0.25);
    }
    if (titleLines.length > 0) {
      tl.fromTo(
        titleLines,
        { opacity: 0.01, yPercent: 108 },
        {
          opacity: 1,
          yPercent: 0,
          duration: 0.85,
          stagger: 0.12,
          ease: 'power4.out',
          clearProps: 'transform',
        },
        0.3,
      );
    }
    if (subtitle) {
      tl.fromTo(subtitle, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.65 }, 0.62);
    }
    if (actions) {
      tl.fromTo(actions, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.55 }, 0.78);
    }
    if (scrollCue) {
      tl.fromTo(scrollCue, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 }, 0.95);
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
  }, container);
}

export function revealMaskedText(
  targets: gsap.TweenTarget,
  options?: {
    trigger?: gsap.DOMTarget;
    duration?: number;
    stagger?: number;
    start?: string;
  },
): gsap.Context | null {
  if (!ensureGsapRegistered()) {
    return null;
  }
  return gsap.context(() => {
    if (prefersReducedMotionQuery()) {
      gsap.set(targets, { yPercent: 0, opacity: 1, clearProps: 'transform' });
      return;
    }

    gsap.fromTo(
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
): gsap.Context | null {
  if (!ensureGsapRegistered()) {
    return null;
  }
  return gsap.context(() => {
    if (prefersReducedMotionQuery()) {
      gsap.set(targets, {
        clipPath: 'inset(0% 0% 0% 0% round 20px)',
        scale: 1,
        opacity: 1,
        clearProps: 'transform',
      });
      return;
    }

    gsap.fromTo(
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
): gsap.Context | null {
  if (!lineEl || !triggerEl || !ensureGsapRegistered()) return null;

  return gsap.context(() => {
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
