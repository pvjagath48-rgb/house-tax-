import type { Transition, Variants } from 'framer-motion';

export const NIVARA_EASE = [0.16, 1, 0.3, 1] as const;

export const defaultTransition: Transition = {
  duration: 0.42,
  ease: NIVARA_EASE,
};

export const fastTransition: Transition = {
  duration: 0.2,
  ease: NIVARA_EASE,
};

export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: defaultTransition },
  exit: { opacity: 0, transition: fastTransition },
};

export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: defaultTransition },
  exit: { opacity: 0, y: 10, transition: fastTransition },
};

export const scaleInVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: defaultTransition },
  exit: { opacity: 0, scale: 0.97, transition: fastTransition },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.04,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: defaultTransition },
};

export const modalOverlayVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.26, ease: NIVARA_EASE } },
  exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.18 } },
};

export const drawerPanelVariants: Variants = {
  hidden: { x: '100%' },
  visible: { x: 0, transition: { duration: 0.3, ease: NIVARA_EASE } },
  exit: { x: '100%', transition: { duration: 0.22, ease: NIVARA_EASE } },
};

export const drawerLeftPanelVariants: Variants = {
  hidden: { x: '-100%' },
  visible: { x: 0, transition: { duration: 0.3, ease: NIVARA_EASE } },
  exit: { x: '-100%', transition: { duration: 0.22, ease: NIVARA_EASE } },
};

export const pageTransitionVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: NIVARA_EASE } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18 } },
};

export function getMotionProps(reducedMotion: boolean, variants: Variants) {
  if (reducedMotion) {
    return {
      initial: false as const,
      animate: 'visible',
      variants: { visible: { opacity: 1, x: 0, y: 0, scale: 1 } },
    };
  }
  return {
    initial: 'hidden',
    animate: 'visible',
    exit: 'exit',
    variants,
  };
}
