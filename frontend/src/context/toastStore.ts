import { createContext } from 'react';
import type { FeedbackTone } from '../components/feedback/Alert';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: FeedbackTone;
}

export interface ToastContextValue {
  notify: (input: Omit<ToastItem, 'id'> & { durationMs?: number }) => string;
  dismiss: (id: string) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);
