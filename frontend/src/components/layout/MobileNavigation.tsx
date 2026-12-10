import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';
import { scrollToSectionById } from '../../utils/formatters';
import { BrandMark } from '../common/BrandMark';
import { Drawer } from '../ui/Drawer';

export interface NavItem {
  label: string;
  to: string;
  icon?: ReactNode;
}

export interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  items: ReadonlyArray<NavItem>;
  actions?: ReactNode;
  activeSection?: string;
}

export function MobileNavigation({
  open,
  onClose,
  items,
  actions,
  activeSection,
}: MobileNavigationProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const handleHashClick = (to: string) => {
    onClose();
    if (location.pathname !== '/') {
      navigate(`/${to}`);
      return;
    }
    window.setTimeout(() => {
      scrollToSectionById(to, reducedMotion);
    }, 180);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Navigation"
      description="NIVARA Platform"
      side="right"
      footer={actions && <div className="flex flex-col gap-2.5">{actions}</div>}
    >
      <div className="mb-6">
        <BrandMark size="sm" withTagline />
      </div>
      <AnimatePresence>
        {open && (
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            {items.map((item, idx) => {
              const isHash = item.to.startsWith('#');
              const hashActive = isHash && activeSection === item.to.slice(1);

              if (isHash) {
                return (
                  <motion.a
                    key={item.to}
                    href={item.to}
                    initial={reducedMotion ? false : { opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: reducedMotion ? 0 : idx * 0.04 }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleHashClick(item.to);
                    }}
                    className={cn(
                      'flex min-h-[44px] items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm font-medium transition-colors',
                      hashActive
                        ? 'border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-[var(--color-text-primary)]',
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </motion.a>
                );
              }

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[44px] items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-[var(--color-text-primary)]',
                    )
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </AnimatePresence>
    </Drawer>
  );
}
