import { useEffect, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export function DesktopCursor() {
  const reducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [position, setPosition] = useState({ x: -100, y: -100 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      setEnabled(false);
      return;
    }

    const pointerFine = window.matchMedia('(pointer: fine)');
    const updateEnabled = () => setEnabled(pointerFine.matches);
    updateEnabled();
    pointerFine.addEventListener('change', updateEnabled);

    return () => pointerFine.removeEventListener('change', updateEnabled);
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (event: MouseEvent) => {
      setPosition({ x: event.clientX, y: event.clientY });
      setVisible(true);
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled]);

  if (!enabled || !visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[var(--z-cursor)] h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--color-emerald-primary)]/45 bg-[var(--color-emerald-primary)]/10 transition-transform duration-75"
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0) translate(-50%, -50%)`,
      }}
    />
  );
}
