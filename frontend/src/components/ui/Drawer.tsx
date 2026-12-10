import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import {
  drawerLeftPanelVariants,
  drawerPanelVariants,
  modalOverlayVariants,
} from '../../animations/motion';
import { useDialogBehavior } from '../../hooks/useDialogBehavior';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: 'left' | 'right';
  className?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = 'right',
  className,
}: DrawerProps) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();

  useDialogBehavior(open, onClose);

  const sideVariants = side === 'left' ? drawerLeftPanelVariants : drawerPanelVariants;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--z-drawer)] flex"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            variants={modalOverlayVariants}
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.aside
            variants={sideVariants}
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            exit="exit"
            className={cn(
              'relative z-10 flex h-full w-full max-w-md flex-col border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] shadow-[var(--shadow-elevated)]',
              side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r',
              className,
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] px-6 py-5">
              <div>
                <h2 id={titleId} className="type-h4 text-[var(--color-text-primary)]">
                  {title}
                </h2>
                {description && (
                  <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

            {footer && (
              <div className="border-t border-[var(--color-border)] px-6 py-4">{footer}</div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
