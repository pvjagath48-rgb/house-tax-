import { createContext } from 'react';

export interface ReducedMotionContextValue {
  prefersReducedMotion: boolean;
}

export const ReducedMotionContext = createContext<ReducedMotionContextValue>({
  prefersReducedMotion: false,
});
