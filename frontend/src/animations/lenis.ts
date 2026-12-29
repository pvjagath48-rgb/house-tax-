import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { prefersReducedMotionQuery } from './gsap';

let activeLenis: Lenis | null = null;
let pluginRegistered = false;

export function initLenisSmoothScroll(): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function' ||
    typeof window.ResizeObserver !== 'function' ||
    prefersReducedMotionQuery()
  ) {
    return () => {};
  }

  if (!pluginRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    pluginRegistered = true;
  }

  // Avoid creating duplicate instances in React StrictMode or nested mounts
  if (activeLenis) {
    activeLenis.destroy();
    activeLenis = null;
  }

  const lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.4,
    respectReducedMotion: true,
    autoRaf: false,
  });

  activeLenis = lenis;

  const onScroll = () => {
    ScrollTrigger.update();
  };
  lenis.on('scroll', onScroll);

  const onTick = (time: number) => {
    if (document.hidden) return;
    lenis.raf(time * 1000);
  };

  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  return () => {
    gsap.ticker.remove(onTick);
    lenis.off('scroll', onScroll);
    lenis.destroy();
    gsap.ticker.lagSmoothing(500, 33);
    if (activeLenis === lenis) {
      activeLenis = null;
    }
  };
}

export function scrollWithLenis(target: HTMLElement, immediate = false): boolean {
  if (!activeLenis) return false;
  activeLenis.scrollTo(target, {
    offset: -72,
    immediate,
    duration: immediate ? 0 : 1.15,
  });
  return true;
}

export function scrollToPositionWithLenis(y: number, immediate = false): boolean {
  if (!activeLenis) return false;
  activeLenis.scrollTo(y, {
    immediate,
    duration: immediate ? 0 : 1.05,
  });
  return true;
}
