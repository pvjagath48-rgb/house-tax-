import { useContext } from 'react';
import { ReducedMotionContext } from '../context/reducedMotionStore';

export function useReducedMotion(): boolean {
  const { prefersReducedMotion } = useContext(ReducedMotionContext);
  return prefersReducedMotion;
}
