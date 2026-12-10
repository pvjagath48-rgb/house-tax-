# NIVARA — Animation System

## Principles

Animations communicate hierarchy and state; they do not delay access to content.

- GSAP handles complex entrance and scroll timelines.
- Framer Motion handles component-level interactions and entrances.
- CSS handles lightweight hover, border and depth effects.
- `prefers-reduced-motion` disables/neutralizes cinematic motion.

## Implemented

- Hero entrance timeline
- Scroll-triggered reveal groups
- Workflow progress line
- Scroll progress parallax
- Feature card depth hover
- Number counters for public and dashboard statistics
- Navigation scroll-state and active-section transitions
- Loading, empty and unavailable states

## Reduced Motion

GSAP explicitly sets revealed states when reduced motion is requested. CSS forces short durations and one animation iteration. The WebGL scene is replaced by a static architectural fallback.
