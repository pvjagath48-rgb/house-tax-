import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type CursorVariant = 'default' | 'open' | 'view' | 'reveal' | 'input';

interface CursorState {
  variant: CursorVariant;
  label: string;
}

export function DesktopCursor() {
  const reducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cursorState, setCursorState] = useState<CursorState>({ variant: 'default', label: '' });
  const [pressed, setPressed] = useState(false);

  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef({ x: -120, y: -120 });
  const ringPos = useRef({ x: -120, y: -120 });
  const dotPos = useRef({ x: -120, y: -120 });
  const visibleRef = useRef(false);
  const stateKeyRef = useRef('default:');

  useEffect(() => {
    if (
      reducedMotion ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      setEnabled(false);
      return;
    }

    const pointerFine = window.matchMedia('(pointer: fine) and (hover: hover)');
    const updateEnabled = () => setEnabled(pointerFine.matches);
    updateEnabled();
    pointerFine.addEventListener('change', updateEnabled);

    const disableOnTouch = () => setEnabled(false);
    window.addEventListener('touchstart', disableOnTouch, { passive: true });

    return () => {
      pointerFine.removeEventListener('change', updateEnabled);
      window.removeEventListener('touchstart', disableOnTouch);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let lastMagneticEl: Element | null = null;
    let lastMagneticCenter: { cx: number; cy: number } | null = null;

    const tick = () => {
      rafId = 0;
      if (document.hidden || !visibleRef.current) return;

      const dxRing = targetPos.current.x - ringPos.current.x;
      const dyRing = targetPos.current.y - ringPos.current.y;
      const dxDot = targetPos.current.x - dotPos.current.x;
      const dyDot = targetPos.current.y - dotPos.current.y;

      ringPos.current.x += dxRing * 0.16;
      ringPos.current.y += dyRing * 0.16;
      dotPos.current.x += dxDot * 0.55;
      dotPos.current.y += dyDot * 0.55;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.current.x}px, ${ringPos.current.y}px, 0) translate(-50%, -50%)`;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotPos.current.x}px, ${dotPos.current.y}px, 0) translate(-50%, -50%)`;
      }

      const settled =
        Math.abs(dxRing) < 0.12 &&
        Math.abs(dyRing) < 0.12 &&
        Math.abs(dxDot) < 0.12 &&
        Math.abs(dyDot) < 0.12;

      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const resolveCursorState = (target: EventTarget | null): CursorState => {
      if (!(target instanceof Element)) return { variant: 'default', label: '' };

      if (target.closest('input, textarea, select')) {
        return { variant: 'input', label: '' };
      }

      const explicitEl = target.closest('[data-cursor]');
      if (explicitEl) {
        const mode = explicitEl.getAttribute('data-cursor');
        const customLabel = explicitEl.getAttribute('data-cursor-label');
        if (mode === 'reveal') {
          const actionTarget = target.closest('a, button, [role="button"]');
          if (actionTarget) {
            return {
              variant: 'open',
              label: actionTarget.getAttribute('data-cursor-label') || 'OPEN',
            };
          }
          return { variant: 'reveal', label: customLabel || 'EXPLORE' };
        }
        if (mode === 'view') {
          return { variant: 'view', label: customLabel || 'VIEW' };
        }
        if (mode === 'open' || mode === 'interactive') {
          return { variant: 'open', label: customLabel || 'OPEN' };
        }
      }

      const interactiveEl = target.closest('a, button, [role="button"]');
      if (interactiveEl) {
        return {
          variant: 'open',
          label: interactiveEl.getAttribute('data-cursor-label') || 'OPEN',
        };
      }

      const visualEl = target.closest('.property-frame, .vision-frame, .experience-frame');
      if (visualEl) {
        return { variant: 'view', label: 'VIEW' };
      }

      return { variant: 'default', label: '' };
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        visibleRef.current = false;
        setVisible(false);
        return;
      }

      let nextX = event.clientX;
      let nextY = event.clientY;
      if (event.target instanceof Element) {
        const magneticTarget = event.target.closest('a, button, [data-magnetic="true"]');
        if (magneticTarget && !magneticTarget.hasAttribute('disabled')) {
          if (magneticTarget !== lastMagneticEl || !lastMagneticCenter) {
            const bounds = magneticTarget.getBoundingClientRect();
            lastMagneticEl = magneticTarget;
            lastMagneticCenter = {
              cx: bounds.left + bounds.width / 2,
              cy: bounds.top + bounds.height / 2,
            };
          }
          nextX = event.clientX + (lastMagneticCenter.cx - event.clientX) * 0.16;
          nextY = event.clientY + (lastMagneticCenter.cy - event.clientY) * 0.16;
        } else {
          lastMagneticEl = null;
          lastMagneticCenter = null;
        }
      }

      targetPos.current.x = nextX;
      targetPos.current.y = nextY;

      if (!visibleRef.current) {
        ringPos.current.x = nextX;
        ringPos.current.y = nextY;
        dotPos.current.x = event.clientX;
        dotPos.current.y = event.clientY;
        visibleRef.current = true;
        setVisible(true);
      }

      scheduleTick();

      const next = resolveCursorState(event.target);
      const nextKey = `${next.variant}:${next.label}`;
      if (nextKey !== stateKeyRef.current) {
        stateKeyRef.current = nextKey;
        setCursorState(next);
      }
    };

    const handleDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      setPressed(true);
    };
    const handleUp = () => setPressed(false);
    const handleLeave = () => {
      visibleRef.current = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setVisible(false);
      setPressed(false);
    };
    const handleVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const invalidateRectCache = () => {
      lastMagneticEl = null;
      lastMagneticCenter = null;
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('pointerup', handleUp, { passive: true });
    window.addEventListener('scroll', invalidateRectCache, { passive: true });
    window.addEventListener('resize', invalidateRectCache, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('scroll', invalidateRectCache);
      window.removeEventListener('resize', invalidateRectCache);
      document.removeEventListener('mouseleave', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleLeave);
    };
  }, [enabled]);

  if (!enabled || !visible) return null;

  const { variant, label } = cursorState;

  const ringClass =
    variant === 'input'
      ? 'h-4 w-4 border-white/25 opacity-30'
      : variant === 'open'
        ? 'h-14 w-14 border-[var(--color-lime)] bg-[var(--color-lime)]/16 shadow-[0_0_24px_rgba(201,255,74,0.2)]'
        : variant === 'view'
          ? 'h-16 w-16 border-[var(--color-metal-light)]/70 bg-[#0b100e]/65 shadow-[0_0_26px_rgba(216,224,220,0.12)]'
          : variant === 'reveal'
            ? 'h-[4.5rem] w-[4.5rem] border-[var(--color-lime)]/65 bg-[var(--color-emerald-primary)]/10 shadow-[0_0_32px_rgba(201,255,74,0.18)]'
            : 'h-7 w-7 border-[var(--color-emerald-primary)]/50 bg-[var(--color-emerald-primary)]/5';

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 z-[var(--z-cursor)] flex items-center justify-center rounded-full border transition-[width,height,border-color,background-color,box-shadow,opacity] duration-200 ease-out ${ringClass}`}
      >
        <div
          className={`flex h-full w-full items-center justify-center rounded-full transition-transform duration-150 ${
            pressed ? 'scale-75' : 'scale-100'
          }`}
        >
          {label && (
            <span className="font-mono text-[9px] font-bold tracking-[0.2em] text-[var(--color-lime)] select-none">
              {label}
            </span>
          )}
        </div>
      </div>

      <div
        ref={dotRef}
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 z-[var(--z-cursor)] rounded-full transition-[width,height,opacity] duration-150 ${
          variant === 'input' || label
            ? 'h-1 w-1 opacity-0'
            : 'h-1.5 w-1.5 bg-[var(--color-lime)] shadow-[0_0_10px_rgba(201,255,74,0.85)] opacity-100'
        }`}
      />
    </>
  );
}
