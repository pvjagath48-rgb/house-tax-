# NIVARA — Frontend Redesign

## Overview

The frontend redesign preserves all existing routes, TanStack Query services, Supabase authentication, Razorpay checkout, citizen workflows and administrator workflows. It introduces a more cinematic public experience while retaining the established dark emerald NIVARA design system.

## Redesigned Components

- Cinematic public hero in `HeroSection.tsx`
- Lazy-loaded architectural WebGL scene in `ArchitecturalScene.tsx`
- Premium feature composition in `FeaturesSection.tsx`
- Five-step workflow in `ProcessSection.tsx`
- Live public telemetry in `StatisticsSection.tsx`
- Dramatic final CTA in `FinalCtaSection.tsx`
- Responsive navigation and public footer
- Global 3D fallback, grid and motion utilities

## Existing Features Preserved

- Citizen and administrator authentication
- Registration and password reset
- Property registration and document uploads
- Verification workflows
- Tax assessments
- Razorpay and simulated test payment modes
- Receipts and notifications
- Admin citizen/property/payment/analytics/report management

## Libraries

No new 3D or motion library was required. The redesign uses dependencies already present:

- React Three Fiber
- Three.js
- GSAP + ScrollTrigger
- Framer Motion
- Recharts
- Lucide React
- TanStack Query
